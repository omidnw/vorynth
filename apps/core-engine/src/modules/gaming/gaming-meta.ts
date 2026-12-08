import type { GamingGameDetails, GamingGameMeta } from "@vorynth/types";

/**
 * Compact list metadata (v1.8.5).
 *
 * The details panel needs the full Steam payload, but game lists only need the
 * fields people filter on. Keeping this small avoids shipping descriptions,
 * screenshots and movie lists with every row.
 */
export function toGameMeta(details: GamingGameDetails): GamingGameMeta {
	return {
		type: details.type,
		releaseDate: details.releaseDate,
		developers: splitLabels(details.developers),
		publishers: splitLabels(details.publishers),
		genres: details.genres,
		features: details.categories,
		platforms: details.platforms,
		free: details.isFree || details.price?.final === 0,
		price: details.price?.formatted ?? null,
		languages: parseSteamLanguages(details.supportedLanguages),
	};
}

/**
 * Split provider label lists on commas.
 *
 * Steam normally returns arrays, but stored payloads (and older caches) can
 * contain one string like "2K, Aspyr (Mac), Aspyr (Linux)". Each part is a
 * separate publisher/developer for filtering and display.
 */
export function normalizeGameDetails(
	details: GamingGameDetails,
): GamingGameDetails {
	return {
		...details,
		developers: splitLabels(details.developers),
		publishers: splitLabels(details.publishers),
	};
}

export function splitLabels(values: string[]): string[] {
	const out: string[] = [];
	for (const value of values) {
		for (const part of value.split(",")) {
			const label = part.trim();
			if (label && !out.includes(label)) out.push(label);
		}
	}
	return out;
}

/**
 * Steam's supported_languages is a comma list where optional audio languages
 * are marked with "*" and followed by a footnote. Strip both so the filter
 * shows clean language names.
 */
export function parseSteamLanguages(value: string | null): string[] {
	if (!value) return [];
	const withoutFootnote = value
		.replace(/<[^>]*>/g, " ")
		.split(/languages with full audio support/i)[0]!
		.replace(/\*/g, "");
	const seen = new Set<string>();
	const out: string[] = [];
	for (const part of withoutFootnote.split(",")) {
		const label = part.replace(/\s+/g, " ").trim();
		if (!label || seen.has(label)) continue;
		seen.add(label);
		out.push(label);
		if (out.length >= 30) break;
	}
	return out;
}
