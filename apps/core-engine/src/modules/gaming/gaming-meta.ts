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
 * Steam's supported_languages is a comma list where full-audio languages are
 * marked with a `<strong>*</strong>` and followed by a footnote. Parse the
 * list and preserve the audio marker for the Details panel (v1.8.6).
 */
export function parseSteamLanguageSupport(
	value: string | null,
): Array<{ name: string; fullAudio: boolean }> {
	if (!value) return [];
	const list = value
		.split(/<br\s*\/?>/i)[0]!
		.split(/languages with full audio support/i)[0]!;
	const seen = new Set<string>();
	const out: Array<{ name: string; fullAudio: boolean }> = [];
	for (const part of list.split(",")) {
		const fullAudio = /<strong>\s*\*\s*<\/strong>/i.test(part);
		const name = part
			.replace(/<[^>]*>/g, " ")
			.replace(/\*/g, "")
			.replace(/\s+/g, " ")
			.trim();
		if (!name || seen.has(name)) continue;
		seen.add(name);
		out.push({ name, fullAudio });
		if (out.length >= 40) break;
	}
	return out;
}

/**
 * Clean language names for the library filters (audio markers and the
 * footnote stripped).
 */
export function parseSteamLanguages(value: string | null): string[] {
	return parseSteamLanguageSupport(value)
		.map((entry) => entry.name)
		.slice(0, 30);
}
