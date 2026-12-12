/**
 * Plain-text sanitizer for provider content (v1.8.4).
 *
 * Steam news bodies arrive as a mix of HTML fragments (`<img>`, `<br>`) and
 * BBCode (`[p]`, `[list]`, `[*]`, `[url=…]`), and include user/publisher text
 * that must never be rendered as markup. The cache stores plain text only, so
 * the reader renders exactly what is stored — no HTML, no remote embeds, no
 * scripts. This also makes cached notes readable offline without a renderer.
 *
 * Builds on the general rule (R-A06): provider/LLM output is untrusted data.
 * Nothing here tries to "interpret" the content — it strips formatting and
 * keeps the words.
 */

import type { GamingNoteImage } from "@vorynth/types";

/** Longest note text kept (characters). */
export const MAX_NOTE_TEXT = 8_000;
/** Longest title kept (characters). */
export const MAX_NOTE_TITLE = 300;

const NAMED_ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	hellip: "…",
	mdash: "—",
	ndash: "–",
	rsquo: "’",
	lsquo: "‘",
	ldquo: "“",
	rdquo: "”",
	bull: "•",
	middot: "·",
	copy: "©",
	reg: "®",
	trade: "™",
};

/** Decode the HTML entities Steam content actually uses. */
export function decodeGamingEntities(input: string): string {
	return input.replace(
		/&(#x?[0-9a-f]+|[a-z][a-z0-9]{1,10});/gi,
		(match, entity: string) => {
			if (entity.startsWith("#x") || entity.startsWith("#X")) {
				const code = Number.parseInt(entity.slice(2), 16);
				return safeCodePoint(code, match);
			}
			if (entity.startsWith("#")) {
				const code = Number.parseInt(entity.slice(1), 10);
				return safeCodePoint(code, match);
			}
			return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
		},
	);
}

function safeCodePoint(code: number, fallback: string): string {
	if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return fallback;
	return String.fromCodePoint(code);
}

/**
 * Convert a provider body into safe, readable plain text.
 * Never throws; empty input yields an empty string.
 */
export function sanitizeGamingText(
	input: string | null | undefined,
	maxLength: number = MAX_NOTE_TEXT,
): string {
	if (!input) return "";
	let text = input;

	// Steam escapes literal brackets in section headers: `\[ MAPS ]`.
	text = text.replace(/\\\[/g, "[").replace(/\\\]/g, "]");

	// Steam media: images use `[img]…[/img]` or `[img src="{STEAM_CLAN_IMAGE}/…"]`
	// and videos use `[video …]…[/video]`. This is a plain-text cache, so drop
	// the whole block (including the CDN URL/placeholder) instead of leaving
	// stray `{STEAM_CLAN_IMAGE}`, `[/img]`, or URL fragments. Do this before
	// list/paragraph handling so an image-only item doesn't create a blank bullet.
	text = text.replace(/\[img\b[^\]]{0,500}?\][\s\S]*?\[\/img\]/gi, " ");
	text = text.replace(/\[img\b[^\]]{0,500}?\]/gi, " ");
	text = text.replace(/\[\/img\]/gi, " ");
	text = text.replace(/\[video\b[^\]]{0,500}?\][\s\S]*?\[\/video\]/gi, " ");
	text = text.replace(/\[video\b[^\]]{0,500}?\]/gi, " ");
	text = text.replace(/\[\/video\]/gi, " ");
	// Unclosed media tags (a line starting an image/video but never closing the
	// BBCode) must not leak a partial tag into the text either.
	text = text.replace(/^[ \t]*\[img\b[^\n]*$/gim, "");
	text = text.replace(/^[ \t]*\[video\b[^\n]*$/gim, "");
	text = text.replace(/\{STEAM_CLAN_IMAGE\}/gi, " ");
	// Unclosed image tags can leave a bare CDN URL on its own line.
	text = text.replace(
		/^[ \t]*(?:https?:\/\/[^\s]+\.(?:png|jpe?g|gif|webp|mp4|webm)(?:\?\S*)?)[ \t]*$/gim,
		"",
	);

	// Elements whose text content is not article text.
	text = text.replace(
		/<(script|style|iframe|object|embed|svg|video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
		" ",
	);
	// Self-closing / unmatched dangerous elements and embedded media.
	text = text.replace(
		/<\/?(script|style|iframe|object|embed|svg|video|audio|img|source|track)\b[^>]*\/?>/gi,
		" ",
	);

	// Lists first — Steam uses `[list][*][p]item[/p][/*]…[/list]`, while some
	// posts use the looser `[list]\n[*] item\n[*] item[/list]`. Handle both so
	// each item renders as one clean `• …` line with no leftover markers.
	text = text.replace(
		/\[list\]([\s\S]*?)\[\/list\]/gi,
		(_match, inner: string) => {
			const items = inner
				.split(/\[\*\]/i)
				.slice(1)
				.map((part) =>
					stripInlineBbcode(
						part.replace(/\[\/\*\]/gi, " ").replace(/\[\/?p\]/gi, " "),
					),
				)
				.map((part) => part.replace(/\s+/g, " ").trim())
				.filter(Boolean);
			return items.length > 0
				? `\n${items.map((item) => `• ${item}`).join("\n")}\n`
				: "\n";
		},
	);

	// Section headers: `[ MAPS ]`, `[ SINGAPORE 2026 MAJOR ]`. The inner space
	// distinguishes them from BBCode tags like `[b]`.
	text = text.replace(/\n?\[\s+([A-Z][A-Z0-9 &/'-]{1,60})\s+\]/g, "\n\n$1\n");

	// Paragraph open tags add nothing; paragraph ends and leftover list-item
	// terminators become line breaks.
	text = text.replace(/\[p\]/gi, "");
	text = text.replace(/\[\/p\]/gi, "\n");
	text = text.replace(/\[\/\*\]/gi, "\n");

	// Structural HTML → line breaks.
	text = text.replace(/<\s*br\s*\/?>/gi, "\n");
	text = text.replace(/<\s*\/\s*(p|div|li|tr|h[1-6]|blockquote)\s*>/gi, "\n");

	// Structural BBCode → line breaks / bullets.
	text = text.replace(/\[\/?(list|quote|h[1-6]|table|tr|td)\]/gi, "\n");
	text = text.replace(/\[\*\]/gi, "\n• ");

	// Links keep their label, never the destination (the note's original URL
	// is preserved separately and shown as the source link).
	text = text.replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, "$1");
	text = text.replace(/\[url\]([\s\S]*?)\[\/url\]/gi, "$1");
	// Inline BBCode formatting tags.
	text = text.replace(
		/\[(\/?)(b|i|u|s|center|left|right|code|spoiler|noparse|hr|quote)\]/gi,
		"",
	);
	// Any remaining BBCode tag is formatting noise.
	text = text.replace(/\[\/?[a-z][^\]\n]{0,80}\]/gi, "");

	// Any remaining HTML tag — strip it, keep nothing that can render.
	text = text.replace(/<\/?[a-z][^>]*>/gi, " ");

	text = decodeGamingEntities(text);
	// Drop control characters but keep newlines/tabs (no literal control bytes
	// in a regex — `\p{Cc}` covers the whole category).
	text = text.replace(/\p{Cc}/gu, (ch) =>
		ch === "\n" || ch === "\t" ? ch : "",
	);
	// Collapse spaces, normalize line structure.
	text = text.replace(/[ \t\f\v]+/g, " ");
	text = text.replace(/ *\n */g, "\n");
	text = text.replace(/\n{3,}/g, "\n\n");
	text = text.trim();

	if (text.length > maxLength) {
		text = `${text.slice(0, maxLength).trimEnd()}…`;
	}
	return text;
}

/** A title is a single line of plain text. */
export function sanitizeGamingTitle(input: string | null | undefined): string {
	const text = sanitizeGamingText(input)
		.replace(/\s*\n+\s*/g, " ")
		.trim();
	if (text.length <= MAX_NOTE_TITLE) return text;
	return `${text.slice(0, MAX_NOTE_TITLE).trimEnd()}…`;
}

/**
 * Extract opt-in note images from raw provider markup (v1.8.4).
 *
 * The plain-text cache intentionally keeps words only. This helper pulls the
 * image URLs out of the ORIGINAL markup before sanitization so the reader can
 * show them beside the text. Only https images on Steam's own CDN are kept;
 * arbitrary hosts, credentials, and over-long URLs are dropped. The result is
 * bounded (max 8) and deduplicated. Videos and other embeds are not extracted.
 */
export const MAX_NOTE_IMAGES = 8;
const STEAM_IMAGE_BASE = "https://clan.fastly.steamstatic.com/images";
/** U+FFFC (object replacement) marks an image position during sanitizing. */
const IMAGE_MARKER = "\uFFFC";

export function extractGamingImages(
	input: string | null | undefined,
): string[] {
	const raw = typeof input === "string" ? input : "";
	if (!raw) return [];
	const out: string[] = [];
	const seen = new Set<string>();
	for (const match of collectImageMatches(raw)) {
		if (seen.has(match.url)) continue;
		seen.add(match.url);
		out.push(match.url);
		if (out.length >= MAX_NOTE_IMAGES) break;
	}
	return out;
}

/**
 * Sanitize one note body and keep the position of every validated image
 * (v1.8.4). The stored text stays plain (safe for search and AI prompts); the
 * reader interleaves images using the recorded offsets. A note cached by an
 * older version has no offsets, so its images carry `offset: null`.
 */
export function sanitizeGamingNote(input: string | null | undefined): {
	text: string;
	images: GamingNoteImage[];
} {
	const raw = typeof input === "string" ? input : "";
	if (!raw) return { text: "", images: [] };
	const matches = collectImageMatches(raw);
	if (matches.length === 0) {
		return { text: sanitizeGamingText(raw), images: [] };
	}

	const seen = new Set<string>();
	const unique = matches
		.filter((match) => {
			if (seen.has(match.url)) return false;
			seen.add(match.url);
			return true;
		})
		.slice(0, MAX_NOTE_IMAGES);

	// Replace from the end so earlier indices stay valid. A marker sits on its
	// own line; removing it later leaves a clean paragraph break.
	let tokenized = raw;
	for (let i = unique.length - 1; i >= 0; i -= 1) {
		const match = unique[i]!;
		tokenized =
			tokenized.slice(0, match.index) +
			`\n${IMAGE_MARKER}\n` +
			tokenized.slice(match.index + match.length);
	}

	const sanitized = sanitizeGamingText(tokenized);
	const rawOffsets: number[] = [];
	let rawOffset = 0;
	for (const char of sanitized) {
		if (char === IMAGE_MARKER) {
			rawOffsets.push(rawOffset);
			continue;
		}
		rawOffset += 1;
	}
	// Removing markers can leave extra blank lines that the next sanitize pass
	// would collapse, so canonicalize now: the stored text must be a fixed
	// point, otherwise offsets drift on the next engine start.
	const rawText = sanitized.split(IMAGE_MARKER).join("");
	const text = sanitizeGamingText(rawText);
	const images: GamingNoteImage[] = [];
	for (let index = 0; index < rawOffsets.length; index += 1) {
		const url = unique[index]?.url;
		if (!url) break;
		const mapped = mapWhitespaceOffset(rawText, text, rawOffsets[index]!);
		const offset = mapped === null ? null : snapOffsetToParagraph(text, mapped);
		images.push({ url, offset });
	}
	return { text, images };
}

/**
 * Normalize stored image offsets against a note's text (v1.8.4).
 *
 * Notes cached by the first positional build can carry offsets computed before
 * the text was fully canonicalized, which could land inside a word. This snaps
 * any unsafe offset back to a paragraph boundary (or drops it to the legacy
 * grid when no boundary is near) and is safe to call on every read/boot.
 */
export function alignNoteImages(
	text: string,
	images: GamingNoteImage[],
): GamingNoteImage[] {
	return images.map((image) => {
		if (image.offset === null || !Number.isFinite(image.offset)) {
			return { url: image.url, offset: null };
		}
		const clamped = Math.max(
			0,
			Math.min(Math.trunc(image.offset), text.length),
		);
		if (clamped === 0 || clamped === text.length) {
			return { url: image.url, offset: clamped };
		}
		if (text[clamped] === "\n") {
			return { url: image.url, offset: clamped };
		}
		return { url: image.url, offset: snapOffsetToParagraph(text, clamped) };
	});
}

/**
 * Map image offsets when a stored text changed only by whitespace
 * normalization (the boot re-sanitizer). Non-whitespace divergence means the
 * offset cannot be trusted and becomes `null`.
 */
export function remapNoteImages(
	oldText: string,
	newText: string,
	images: GamingNoteImage[],
): GamingNoteImage[] {
	return images.map((image) => {
		if (image.offset === null) return { url: image.url, offset: null };
		const mapped = mapWhitespaceOffset(oldText, newText, image.offset);
		return { url: image.url, offset: mapped };
	});
}

/**
 * Map a boundary from `source` to `target` when `target` is `source` with
 * whitespace characters removed (no other edits).
 */
function mapWhitespaceOffset(
	source: string,
	target: string,
	offset: number,
): number | null {
	const limit = Math.max(0, Math.min(offset, source.length));
	let sourceIndex = 0;
	let targetIndex = 0;
	while (sourceIndex < limit && targetIndex < target.length) {
		if (source[sourceIndex] === target[targetIndex]) {
			sourceIndex += 1;
			targetIndex += 1;
		} else if (/\s/.test(source[sourceIndex]!)) {
			sourceIndex += 1;
		} else {
			return null;
		}
	}
	while (sourceIndex < limit) {
		if (!/\s/.test(source[sourceIndex]!)) return null;
		sourceIndex += 1;
	}
	return targetIndex;
}

/** The nearest paragraph boundary at/around an offset, or null when far away. */
function snapOffsetToParagraph(text: string, offset: number): number | null {
	const pos = Math.max(0, Math.min(offset, text.length));
	if (pos === 0 || pos === text.length) return pos;
	if (text[pos] === "\n") return pos;
	// An image belongs to the gap before it; drift moves the offset forward by
	// at most a few collapsed newlines, so a nearby preceding newline is it.
	for (let distance = 1; distance <= 400; distance += 1) {
		const back = pos - distance;
		if (back <= 0) break;
		if (text[back] === "\n") return back;
	}
	for (let distance = 1; distance <= 40; distance += 1) {
		const forward = pos + distance;
		if (forward >= text.length) break;
		if (text[forward] === "\n") return forward;
	}
	return null;
}

interface ImageMatch {
	index: number;
	length: number;
	url: string;
}

/** All validated Steam-CDN images in raw markup, in document order. */
function collectImageMatches(raw: string): ImageMatch[] {
	const matches: ImageMatch[] = [];
	let match: RegExpExecArray | null;

	// [img]…[/img] / [img src="…"] / unclosed [img …] variants.
	const bbcode = /\[img\b([^\]]{0,1000})\]([\s\S]{0,3000}?)(?:\[\/img\]|$)/gi;
	while ((match = bbcode.exec(raw))) {
		const attrs = match[1] ?? "";
		const inner = (match[2] ?? "").trim();
		const src = /src\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? null;
		const anyUrl =
			/(https?:\/\/[^\s"'<>]+|\{STEAM_CLAN_IMAGE\}\/[^\s"'<>]+)/i.exec(
				`${attrs} ${inner}`,
			)?.[1] ?? null;
		const url = normalizeSteamImageUrl(src ?? anyUrl ?? inner);
		if (url) matches.push({ index: match.index, length: match[0].length, url });
		if (match[0].length === 0) bbcode.lastIndex += 1;
	}

	// Raw HTML images (the sanitizer still removes them from the text).
	const html = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
	while ((match = html.exec(raw))) {
		const url = normalizeSteamImageUrl(match[1] ?? "");
		if (url) matches.push({ index: match.index, length: match[0].length, url });
		if (match[0].length === 0) html.lastIndex += 1;
	}

	matches.sort((a, b) => a.index - b.index);
	const out: ImageMatch[] = [];
	let lastEnd = -1;
	for (const candidate of matches) {
		// Overlapping matches (unlikely) must not corrupt the text splice.
		if (candidate.index < lastEnd) continue;
		out.push(candidate);
		lastEnd = candidate.index + candidate.length;
	}
	return out;
}

/** True when a value is a safe, https Steam-CDN image URL. */
export function isSteamImageUrl(raw: string | null | undefined): boolean {
	return normalizeSteamImageUrl(raw ?? "") !== null;
}

function normalizeSteamImageUrl(raw: string): string | null {
	const value = raw.trim().replace(/\{STEAM_CLAN_IMAGE\}/gi, STEAM_IMAGE_BASE);
	if (!value || value.length > 2_048) return null;
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return null;
	}
	if (url.protocol !== "https:") return null;
	if (url.username || url.password) return null;
	const host = url.hostname.toLowerCase();
	if (host !== "steamstatic.com" && !host.endsWith(".steamstatic.com")) {
		return null;
	}
	return url.toString();
}

/**
 * Strip inline BBCode formatting but keep the words — used on each list item
 * before it becomes a `•` line, so item text never carries tags across lines.
 */
function stripInlineBbcode(input: string): string {
	return input
		.replace(/\[url=[^\]]*\]([\s\S]*?)\[\/url\]/gi, "$1")
		.replace(/\[url\]([\s\S]*?)\[\/url\]/gi, "$1")
		.replace(
			/\[(\/?)(b|i|u|s|center|left|right|code|spoiler|noparse|hr|quote)\]/gi,
			"",
		)
		.replace(/\[\/?[a-z][^\]\n]{0,80}\]/gi, "");
}
