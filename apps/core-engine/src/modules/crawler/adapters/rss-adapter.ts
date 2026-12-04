import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import Parser from "rss-parser";
import type { Article } from "@vorynth/types";
import type {
	ParseContext,
	RawFetchedItem,
	SourceAdapter,
} from "../source-adapter.js";
import { htmlToReadableText } from "./html-extract.js";
import { articleHash } from "../hashing.js";

/**
 * RSS source adapter (project-details.md §28).
 *
 * The first adapter implemented for the vertical slice. Uses `rss-parser` to
 * turn a feed URL into normalized Articles. New adapters (GitHub, arXiv, …)
 * follow the same shape and register in `CrawlerService`.
 */
@Injectable()
export class RssAdapter implements SourceAdapter {
	readonly name = "rss";
	private readonly logger = new Logger("RssAdapter");
	private readonly parser = new Parser<unknown, unknown>({
		timeout: 15_000,
		customFields: {},
	});

	validate(config: Record<string, unknown>): boolean {
		const feedUrl = config["feedUrl"];
		return typeof feedUrl === "string" && feedUrl.startsWith("http");
	}

	async fetch(config: Record<string, unknown>): Promise<RawFetchedItem[]> {
		const feedUrl = String(config["feedUrl"] ?? "");
		if (!feedUrl) throw new Error("rss: missing feedUrl in configuration");

		// v1.8.3 — per-source body preference (sources.configuration.extraction.
		// feedPriority). Default: prefer the feed's full HTML body, then the
		// description, then the plain snippet/summary.
		const extraction = (config["extraction"] ?? {}) as {
			feedPriority?: unknown;
		};
		const priority = Array.isArray(extraction.feedPriority)
			? extraction.feedPriority.filter(
					(p): p is string => typeof p === "string" && p.length > 0,
				)
			: DEFAULT_FEED_PRIORITY;

		const feed = await this.parser.parseURL(feedUrl);
		const items: RawFetchedItem[] = [];

		for (const entry of feed.items ?? []) {
			const title = (entry.title ?? "").trim();
			if (!title) continue;
			// v1.8.3 — content:encoded-aware body selection (see selectFeedBody).
			// rss-parser maps RSS 2.0 <description> → entry.content and
			// <content:encoded> → entry["content:encoded"]; reading only the
			// former is what produced empty bodies for feeds that publish their
			// full body in content:encoded with a short/empty description.
			const { content, rawContent } = selectFeedBody(
				entry as unknown as Record<string, unknown>,
				priority,
			);
			items.push({
				title,
				content,
				rawContent,
				url: entry.link ?? "",
				author: toCreatorName(entry.creator),
				publishedAt: entry.isoDate
					? new Date(entry.isoDate)
					: entry.pubDate
						? new Date(entry.pubDate)
						: undefined,
				raw: entry,
			});
		}

		this.logger.log(`rss: fetched ${items.length} items from ${feedUrl}`);
		return items;
	}

	parse(item: RawFetchedItem, ctx: ParseContext): Article {
		const publishedAt = item.publishedAt ?? null;
		return {
			id: randomUUID(),
			sourceId: ctx.sourceId,
			title: item.title,
			content: item.content,
			...(item.rawContent ? { rawContent: item.rawContent } : {}),
			url: item.url,
			author: item.author ?? null,
			publishedAt,
			collectedAt: new Date(),
			hash: articleHash({
				title: item.title,
				publishedAt,
				sourceId: ctx.sourceId,
			}),
		};
	}
}

/** Default feed-body preference order (v1.8.3). */
export const DEFAULT_FEED_PRIORITY = [
	"content:encoded",
	"content",
	"snippet",
] as const;

/**
 * Pick the best body from a feed entry (v1.8.3).
 *
 * rss-parser maps RSS 2.0 `<description>` → `entry.content` and
 * `<content:encoded>` → `entry["content:encoded"]`. Iterating the configured
 * priority (default: content:encoded → description → snippet/summary) fixes
 * the empty-body bug: a feed that publishes its full body in `content:encoded`
 * but keeps `<description>` short/empty previously stored "".
 *
 * A candidate that yields no readable text is skipped — this covers feeds
 * whose `<description>` is only an image or markup (htmlToReadableText →
 * ""), where the plain snippet/summary still carries real prose.
 *
 * `rawContent` is the chosen candidate's markup when it looks like HTML
 * (rendered by Story Renderers); `content` is always the canonical readable
 * text (R-A05).
 */
export function selectFeedBody(
	entry: Record<string, unknown>,
	priority: readonly string[] = DEFAULT_FEED_PRIORITY,
): { content: string; rawContent: string | null } {
	const candidates: Record<string, string | null> = {
		"content:encoded": stringOrNull(entry["content:encoded"]),
		content: stringOrNull(entry.content),
		snippet: stringOrNull(entry.contentSnippet) ?? stringOrNull(entry.summary),
	};
	for (const key of priority) {
		const raw = candidates[key];
		if (!raw || !raw.trim()) continue;
		// v1.8.3 — pass the entry title so a leading <h3>title</h3> inside
		// content:encoded is stripped from the readable body (the title field
		// already carries it).
		const readable = htmlToReadableText(raw, stringOrNull(entry.title)).trim();
		if (!readable) continue;
		return { content: readable, rawContent: isMarkup(raw) ? raw : null };
	}
	return { content: "", rawContent: null };
}

function stringOrNull(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

/** True when a body carries markup rather than plain text. */
function isMarkup(value: string): boolean {
	return /<\/?[a-zA-Z][^>]*>/.test(value);
}

/**
 * Coerce a feed's `<dc:creator>` value to a plain string author name.
 *
 * rss-parser hands most feeds back a string, but feeds that nest elements
 * inside `<dc:creator>` (e.g. blog.google's structured author block) come back
 * as an object like `{ name: ["News from Google Team"], title: [""], ... }`.
 * The Article type says author is `string | null` — an object must never reach
 * the DB write path (better-sqlite3 rejects it and the whole source collect
 * rolls back), so extract the name from whatever shape we get (R-A06).
 */
export function toCreatorName(creator: unknown): string | undefined {
	if (typeof creator === "string") {
		const t = creator.trim();
		return t || undefined;
	}
	if (Array.isArray(creator)) {
		const t = creator
			.map((c) => toCreatorName(c))
			.filter((c): c is string => Boolean(c))
			.join(", ");
		return t || undefined;
	}
	if (creator && typeof creator === "object") {
		const name = (creator as Record<string, unknown>)["name"];
		return toCreatorName(Array.isArray(name) ? name[0] : name);
	}
	return undefined;
}
