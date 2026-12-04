import * as cheerio from "cheerio";
import { Logger } from "@nestjs/common";

/**
 * Shared HTML fetching/extraction for the v1.8.0 page-crawling adapters
 * (html, sitemap). Kept adapter-independent so both can reuse it.
 *
 * Uses cheerio for selector-based extraction (the engine has no DOM library —
 * media.service uses regex scans because it only needs URLs; crawling needs
 * real selectors, hence the dependency, see R-D05).
 */

export interface PageSelectors {
	titleSelector?: string;
	contentSelector?: string;
	dateSelector?: string;
	authorSelector?: string;
}

export interface ExtractedPage {
	title: string;
	content: string;
	url: string;
	author?: string;
	publishedAt?: Date;
}

const logger = new Logger("HtmlExtract");

const USER_AGENT =
	"Mozilla/5.0 (compatible; Vorynth/1.0; +https://vorynth.local)";

const FETCH_TIMEOUT_MS = 20_000;
/** Wayback gets a shorter budget — a slow archive must not stall a whole
 *  collect/health run on top of the origin's 20s timeout. */
const WAYBACK_TIMEOUT_MS = 15_000;

/**
 * Fetch a URL as text with a timeout + UA (matches media.service pattern).
 *
 * When the origin refuses us with 403 (bot protection — openai.com and other
 * Cloudflare-fronted sites block every non-browser client), retry through the
 * Wayback Machine's nearest snapshot (`/web/2/`) so stored articles can still
 * get their full text. Best-effort: any failure keeps the caller's snippet —
 * enrichment never downgrades stored content.
 */
export async function fetchPage(url: string): Promise<string | null> {
	const direct = await fetchRaw(url, FETCH_TIMEOUT_MS);
	if (direct.body !== null) return direct.body;
	if (direct.status === 403) {
		const archived = await fetchRaw(waybackUrl(url), WAYBACK_TIMEOUT_MS);
		if (archived.body !== null) {
			logger.log(`fetchPage ${url} → served from wayback`);
			return archived.body;
		}
	}
	if (direct.error) {
		logger.warn(`fetchPage failed for ${url}: ${direct.error}`);
	} else {
		logger.warn(`fetchPage ${url} → ${direct.status}`);
	}
	return null;
}

async function fetchRaw(
	url: string,
	timeoutMs: number,
): Promise<{ status: number; body: string | null; error?: string }> {
	try {
		const res = await fetch(url, {
			headers: { "user-agent": USER_AGENT },
			redirect: "follow",
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (!res.ok) return { status: res.status, body: null };
		return { status: res.status, body: await res.text() };
	} catch (err) {
		return { status: 0, body: null, error: (err as Error).message };
	}
}

/** Wayback snapshot URL — `/web/2/` resolves to the nearest snapshot. */
function waybackUrl(url: string): string {
	return `https://web.archive.org/web/2/${url}`;
}

/**
 * Extract title/content/date/author from a page's HTML using CSS selectors.
 * Falls back to common patterns when a selector is missing.
 */
export function extractArticle(
	html: string,
	url: string,
	selectors: PageSelectors,
): ExtractedPage {
	const $ = cheerio.load(html);

	// Cheerio's `.text()` concatenates every descendant text node — including
	// the contents of `<script>`/`<style>` (inline JSON state, JSON-LD) and the
	// fallback text inside `<audio>`/`<video>` ("Your browser does not support
	// the audio element."). Strip those before extraction so the body is the
	// article's prose, not the page's UI chrome (v1.8.0 content-quality fix).
	// v1.8.3 — `<nav>` (breadcrumbs, site nav) is page furniture, never prose.
	$(
		"script, style, noscript, template, svg, audio, video, canvas, iframe, nav",
	).remove();

	// Paragraph breaks at block boundaries (v1.8.0 readability fix): `.text()`
	// otherwise concatenates every text node with no separator, flattening
	// paragraphs/headings/lists into one wall of words ("...every team.Set the
	// ground rulesWe started..."). A break after each block element (<br> gets
	// a single line break) and normalizeWs below preserve the structure.
	prepareDocument($);

	const title =
		firstText($, selectors.titleSelector) ??
		$("h1").first().text().trim() ??
		$("title").first().text().trim() ??
		"";

	const content =
		firstText($, selectors.contentSelector) ??
		$("article").first().text().trim() ??
		$("main").first().text().trim() ??
		"";

	const dateStr =
		firstDateTime($, selectors.dateSelector) ??
		$("time").first().attr("datetime");
	const author = firstText($, selectors.authorSelector) || undefined;

	let publishedAt: Date | undefined;
	if (dateStr) {
		const d = new Date(dateStr);
		if (!Number.isNaN(d.getTime())) publishedAt = d;
	}

	return {
		title: normalizeWs(title),
		content: cleanBody(
			// v1.8.3 — drop a leading duplicate of the page title (the h1 lives
			// inside <article>; the title field carries it) and the byline block
			// (author/role/date — redundant with the article header metadata).
			stripBylineHead(stripLeadingTitle(content, title)),
		).slice(0, 50_000),
		url,
		author: author ? normalizeWs(author) : undefined,
		publishedAt,
	};

	function firstText(
		$root: cheerio.CheerioAPI,
		selector?: string,
	): string | null {
		if (!selector) return null;
		try {
			const el = $root(selector).first();
			if (el.length === 0) return null;
			return el.text().trim() || (el.attr("content") ?? "").trim() || null;
		} catch {
			return null; // invalid selector → fall through to defaults
		}
	}

	/** For dates, prefer the element's `datetime` attribute over its text. */
	function firstDateTime(
		$root: cheerio.CheerioAPI,
		selector?: string,
	): string | null {
		if (!selector) return null;
		try {
			const el = $root(selector).first();
			if (el.length === 0) return null;
			const dt = el.attr("datetime")?.trim();
			if (dt) return dt;
			const text = el.text().trim();
			return text || (el.attr("content") ?? "").trim() || null;
		} catch {
			return null; // invalid selector → fall through to defaults
		}
	}
}

/**
 * Prepare a loaded document for text extraction (v1.8.0):
 *   1. Drop UI chrome — scripts, styles, media fallbacks, iframes (their text
 *      is page furniture, not the article).
 *   2. Turn `<table>`s into readable markdown pipe blocks BEFORE the
 *      block-break pass — otherwise each cell flattens into its own
 *      line-separated fragment and the table reads as a jumbled wall
 *      (HashiCorp-style tables were the exact symptom).
 *   3. Mark block boundaries so `.text()` keeps paragraph breaks.
 */
function prepareDocument($: cheerio.CheerioAPI): void {
	// Cheerio's `.text()` concatenates every descendant text node — including
	// the contents of `<script>`/`<style>` (inline JSON state, JSON-LD) and the
	// fallback text inside `<audio>`/`<video>` ("Your browser does not support
	// the audio element."). Strip those before extraction so the body is the
	// article's prose, not the page's UI chrome (v1.8.0 content-quality fix).
	// v1.8.3 — `<nav>` (breadcrumbs, site nav) is page furniture, never prose.
	$(
		"script, style, noscript, template, svg, audio, video, canvas, iframe, nav",
	).remove();

	// v1.8.3 — inline markup must not glue adjacent words when its tags are
	// stripped (cheerio's .text() concatenates with no separator, so
	// `<code>started_watching</code>edges` → "started_watchingedges").
	spaceInlineTags($);

	$("table").each((_, table) => {
		const md = tableToMarkdown($, $(table));
		if (md) $(table).replaceWith(`<div>\n${md}\n</div>`);
		else $(table).remove();
	});

	// <br> gets a single line break; every block element a paragraph break.
	$("br").replaceWith("\n");
	$(
		"p, div, h1, h2, h3, h4, h5, h6, li, ul, ol, blockquote, pre, figcaption, summary, details, hr, table, tr, td, th, header, footer, section, article, aside, nav, main",
	).each((_, el) => {
		$(el).after("\n\n");
	});
}

/**
 * Inline elements whose stripped markup would otherwise glue adjacent words
 * together (cheerio's `.text()` concatenates with no separator — e.g.
 * `<code>started_watching</code>edges` reads "started_watchingedges" in the
 * flattened text). Insert a space after each UNLESS the next sibling already
 * begins with whitespace or punctuation ("<code>x</code> is",
 * "<code>x</code>.") where a space would read wrong (v1.8.3 readability).
 */
const INLINE_TAGS =
	"code, a, strong, em, b, i, u, s, span, small, mark, sub, sup, q, cite, abbr, time, kbd, samp, var, del, ins, dfn, data, wbr, bdi, bdo, ruby, rt, rp, tt, font";

function spaceInlineTags($: cheerio.CheerioAPI): void {
	$(INLINE_TAGS).each((_, el) => {
		// Cheerio's `.next()` only sees element siblings — text nodes are what
		// glue the words, so walk the raw DOM sibling (includes text nodes).
		const nextNode = el.nextSibling;
		if (!nextNode) return;
		if (nextNode.nodeType === 3 /* text */) {
			const first = (nextNode.data ?? "")[0] ?? "";
			// Already separated by whitespace or punctuation — a space would read
			// wrong ("<code>x</code> is", "<code>x</code>.").
			if (/\s/.test(first) || ".,;:!?)]»›\"'}%".includes(first)) return;
		}
		$(el).after(" ");
	});
}

/**
 * Convert a `<table>` into a markdown pipe block — one line per row, cells in
 * order, pipe characters escaped. Returns "" for an empty/headerless table
 * (the caller drops it).
 */
function tableToMarkdown(
	$: cheerio.CheerioAPI,
	$table: ReturnType<typeof $>,
): string {
	const rows: string[][] = [];
	$table.find("tr").each((_, tr) => {
		const cells: string[] = [];
		$(tr)
			.find("th, td")
			.each((_, cell) => {
				const text = normalizeWs($(cell).text())
					.replace(/\n+/g, " ")
					.replace(/\|/g, "\\|");
				cells.push(text);
			});
		if (cells.length > 0) rows.push(cells);
	});
	if (rows.length === 0) return "";
	const width = Math.max(...rows.map((r) => r.length));
	const line = (cells: string[]) => {
		const c = [...cells];
		while (c.length < width) c.push("");
		return `| ${c.join(" | ")} |`;
	};
	const out = [line(rows[0]!), `| ${Array(width).fill("---").join(" | ")} |`];
	for (const r of rows.slice(1)) out.push(line(r));
	return out.join("\n");
}

/**
 * Convert arbitrary HTML — feed `content:encoded`, a whole page — into
 * readable text with paragraph breaks preserved and tables as markdown
 * blocks. The same extraction the page crawlers use; the RSS adapter runs
 * feed HTML through this so it reads like extracted prose instead of
 * rss-parser's naive tag-strip (which flattens tables into a wall of cells).
 */
export function htmlToReadableText(
	html: string,
	title?: string | null,
): string {
	const $ = cheerio.load(html);
	prepareDocument($);
	return cleanBody(stripLeadingTitle($("body").first().text() ?? "", title));
}

/**
 * v1.8.3 — drop a leading duplicate of the article title from an extracted
 * body. The h1 (or a feed's leading `<h3>title</h3>`) sits inside the content
 * container, and the title field already carries it (the reader header renders
 * it). Only fires when the body literally starts with the title, or the title
 * shows up within the first ~200 chars — never mid-article.
 */
function stripLeadingTitle(text: string, title?: string | null): string {
	if (!title) return text;
	const t = text.trimStart();
	if (t.startsWith(title)) return t.slice(title.length);
	const at = t.indexOf(title);
	if (at > 0 && at < 200) return t.slice(at + title.length);
	return text;
}

/**
 * v1.8.3 — a leading byline block, "<Name>\n\n<Role>\n\n<Month Day, Year>"
 * (Google AI Blog style), duplicates the article header's author + date
 * metadata. Conservative: only the strict 3-line shape with a real date is cut,
 * so a news dateline or an article whose first lines aren't a byline survive.
 * Line separators are `\s+` (raw block breaks + source indentation); the date
 * anchor at the end makes the name/role split unambiguous.
 */
const BYLINE_HEAD =
	/^\s*[A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*){0,2}\s+[A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*){0,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\s+/;

function stripBylineHead(text: string): string {
	return text.replace(BYLINE_HEAD, "");
}

/** Resolve a possibly-relative URL against a base URL. */
export function resolveUrl(rel: string, baseUrl: string): string {
	try {
		return new URL(rel, baseUrl).href;
	} catch {
		return rel;
	}
}

/**
 * Collapse whitespace but PRESERVE paragraph breaks (v1.8.0 readability):
 * extraction inserts `\n\n` at block boundaries, so a blank line is a real
 * paragraph boundary in the flattened text. Collapse horizontal whitespace,
 * strip stray spaces around newlines, and clamp 3+ newlines to one blank
 * line — never collapse `\n\n` back into a single space, or the body reads as
 * one wall of words again.
 */

/**
 * Common English words that realistically follow a code token in prose
 * (v1.8.3). Medium's feed serialization drops the space after an inline code
 * element, gluing it to the next word ("started_watchingedges"). We split
 * ONLY when a snake_case identifier is directly followed by one of these
 * words — never mid-identifier, so real tokens like `view_state` are safe.
 * Longest-first so alternation prefers the longer word.
 */
const GLUED_WORDS = [
	"through",
	"between",
	"against",
	"because",
	"without",
	"within",
	"during",
	"across",
	"around",
	"before",
	"after",
	"using",
	"being",
	"would",
	"could",
	"should",
	"until",
	"since",
	"where",
	"which",
	"their",
	"there",
	"these",
	"those",
	"other",
	"every",
	"still",
	"while",
	"from",
	"with",
	"that",
	"this",
	"than",
	"then",
	"them",
	"they",
	"have",
	"were",
	"will",
	"more",
	"most",
	"some",
	"such",
	"only",
	"when",
	"what",
	"your",
	"just",
	"into",
	"edges",
	"nodes",
	"value",
	"items",
	"files",
	"data",
	"type",
	"field",
	"method",
	"model",
	"query",
	"count",
	"input",
	"output",
	"result",
	"config",
	"the",
	"and",
	"for",
	"are",
	"was",
	"has",
	"had",
	"but",
	"can",
	"all",
	"any",
	"may",
	"our",
	"out",
	"its",
	"not",
	"you",
	"his",
	"her",
	"new",
	"old",
	"one",
	"two",
	"way",
	"see",
	"set",
	"use",
	"get",
	"few",
	"now",
	"how",
	"why",
	"who",
	"did",
	"does",
	"is",
	"in",
	"on",
	"at",
	"to",
	"of",
	"by",
	"as",
	"it",
	"he",
	"we",
	"an",
	"or",
	"if",
	"be",
	"so",
	"up",
	"us",
	"do",
	"go",
	"no",
	"me",
	"my",
	"a",
];

const GLUED_WORD_RE = new RegExp(
	`([a-z0-9]+_[a-z0-9]+)(${GLUED_WORDS.join("|")})(?![a-z0-9])`,
	"g",
);

function normalizeWs(s: string): string {
	return (
		s
			// v1.8.3 — invisible/zero-width characters are layout artifacts
			// (Medium's copy is full of them) — remove entirely so they never
			// linger between words.
			.replace(/[\u200b-\u200f\u2060-\u2063\ufeff\u00ad]/g, "")
			// v1.8.3 — a snake_case identifier glued to a common following word
			// (Medium feed serialization drops the space after an inline code
			// token). Split the glue apart ("started_watchingedges" → "started_
			// watching edges"); real identifiers never end in a common word, so
			// this can't split inside a token.
			.replace(GLUED_WORD_RE, "$1 $2")
			// Non-breaking spaces are layout artifacts (feed HTML is full of them);
			// narrow spacing variants (thin/hair space) too — collapse them with
			// regular spaces so words don't glue together.
			.replace(/[\u00a0\u2009\u200a \t]+/g, " ")
			.replace(/ ?\n ?/g, "\n")
			.replace(/\n{3,}/g, "\n\n")
			.trim()
	);
}

/**
 * Strip residual extraction junk from a body: single-level JSON data blobs
 * (e.g. `{"play_video": "Play video", ...}`) that survived outside `<script>`
 * tags, then collapse whitespace. Prose rarely contains `{...}` runs this
 * long, so removing them is a safe readability trade-off.
 */
function cleanBody(s: string): string {
	const withoutJson = s.replace(/\{[^{}]{10,}\}/g, " ");
	return normalizeWs(withoutJson);
}
