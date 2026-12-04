import type {
	SourceExtractionMode,
	SourceStructureAnalysis,
	SourceType,
} from "@vorynth/types";

/**
 * Source structure analysis (v1.8.3) — what a test fetch tells us about a
 * feed's shape. Pure, so it's unit-testable without a DB: feed flavor, which
 * fields the sampled items actually carry (RSS is "standard" but every site
 * fills it differently), the representative body length, and an honest
 * Story Renderer + extraction-mode suggestion based on what was found.
 */

/** Items the analyzer can inspect — the adapter's raw fetched items. */
export interface StructureSample {
	title: string;
	content: string;
	rawContent?: string | null;
	author?: string | null;
	publishedAt?: Date | null;
	/** The adapter's raw payload (rss-parser entry etc.). */
	raw?: unknown;
}

/** A feed body at or above this length is treated as already full. */
const FULL_BODY_CHARS = 800;

export function analyzeStructure(
	items: StructureSample[],
	sourceType: SourceType,
): SourceStructureAnalysis {
	const sample = items.slice(0, 10);
	const hasText = (v: unknown): boolean =>
		typeof v === "string" && v.trim().length > 0;

	const entry = (raw: unknown): Record<string, unknown> | null =>
		raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;

	const fieldsFound = {
		title: sample.some((i) => hasText(i.title)),
		description: sample.some((i) => hasText(i.content)),
		contentEncoded: sample.some((i) =>
			hasText(entry(i.raw)?.["content:encoded"]),
		),
		images: sample.some(
			(i) =>
				Boolean(
					entry(i.raw)?.["media:content"] ||
					entry(i.raw)?.["media:thumbnail"] ||
					entry(i.raw)?.enclosure,
				) || (i.rawContent ? /<img\b/i.test(i.rawContent) : false),
		),
		author: sample.some((i) => hasText(i.author)),
		publishedAt: sample.some((i) => i.publishedAt != null),
		categories: sample.some((i) => Array.isArray(entry(i.raw)?.categories)),
	};

	const lengths = sample.map((i) => i.content.trim().length);
	const contentSampleLength = median(lengths);
	const fullBody = contentSampleLength >= FULL_BODY_CHARS;

	const suggestedRenderer =
		sourceType === "github"
			? "github-release"
			: sourceType === "arxiv"
				? "arxiv"
				: "generic";

	const suggestedExtraction: SourceExtractionMode =
		sourceType === "github" || sourceType === "arxiv"
			? "feed" // the release/abstract IS the story — never page-fetch
			: fieldsFound.contentEncoded && fullBody
				? "feed"
				: "auto";

	return {
		analyzedAt: new Date().toISOString(),
		feedType: feedTypeFor(sourceType),
		fieldsFound,
		contentSampleLength,
		suggestedRenderer,
		suggestedExtraction,
	};
}

function feedTypeFor(sourceType: SourceType): string {
	switch (sourceType) {
		case "github":
			return "github-atom";
		case "arxiv":
			return "arxiv-atom";
		case "rss":
			return "rss-2.0";
		case "html":
			return "html";
		case "sitemap":
			return "sitemap";
		case "api":
			return "api";
	}
}

/** Median of the sample lengths (0 for an empty sample). */
function median(values: number[]): number {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1
		? sorted[mid]!
		: Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}
