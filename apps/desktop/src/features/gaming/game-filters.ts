import type { GamingGameMeta } from "@vorynth/types";

/**
 * Game list filters (v1.8.5).
 *
 * Every filter is derived from Steam's own app details (cached by the quiet
 * background pass), never inferred from a title. A game whose details are not
 * cached yet cannot truthfully match a metadata filter, so it is hidden while
 * such a filter is active; the controls say how many games are waiting.
 */

export type GamePlatform = "windows" | "mac" | "linux";
export type GamePriceFilter = "free" | "paid";
export type GameReleaseWindow = "2y" | "5y" | "10y";

export interface GameFilterState {
	type: string;
	genre: string;
	feature: string;
	developer: string;
	publisher: string;
	platform: GamePlatform | "";
	price: GamePriceFilter | "";
	language: string;
	release: GameReleaseWindow | "";
}

export const EMPTY_GAME_FILTERS: GameFilterState = {
	type: "",
	genre: "",
	feature: "",
	developer: "",
	publisher: "",
	platform: "",
	price: "",
	language: "",
	release: "",
};

export interface GameFilterOptions {
	types: string[];
	genres: string[];
	features: string[];
	developers: string[];
	publishers: string[];
	languages: string[];
	platforms: GamePlatform[];
	prices: GamePriceFilter[];
}

/**
 * Add provider labels, splitting comma-joined values.
 *
 * Steam sometimes returns a single string like "2K, Aspyr (Mac), Aspyr
 * (Linux)" (or a cached older payload does). Each comma part is a distinct
 * publisher/developer and must appear as its own filter option.
 */
function addLabels(target: Set<string>, values: string[]): void {
	for (const value of values) {
		for (const part of value.split(",")) {
			const label = part.trim();
			if (label) target.add(label);
		}
	}
}

/** Unique, sorted values present in the current list's metadata. */
export function collectGameFilterOptions(
	metas: Array<GamingGameMeta | null | undefined>,
): GameFilterOptions {
	const types = new Set<string>();
	const genres = new Set<string>();
	const features = new Set<string>();
	const developers = new Set<string>();
	const publishers = new Set<string>();
	const languages = new Set<string>();
	const platforms = new Set<GamePlatform>();
	const prices = new Set<GamePriceFilter>();
	for (const meta of metas) {
		if (!meta) continue;
		if (meta.type) types.add(meta.type);
		addLabels(genres, meta.genres);
		addLabels(features, meta.features);
		addLabels(developers, meta.developers);
		addLabels(publishers, meta.publishers);
		addLabels(languages, meta.languages);
		if (meta.platforms.windows) platforms.add("windows");
		if (meta.platforms.mac) platforms.add("mac");
		if (meta.platforms.linux) platforms.add("linux");
		prices.add(meta.free ? "free" : "paid");
	}
	const sorted = (values: Set<string>) =>
		[...values].sort((a, b) => a.localeCompare(b));
	return {
		types: sorted(types),
		genres: sorted(genres),
		features: sorted(features),
		developers: sorted(developers),
		publishers: sorted(publishers),
		languages: sorted(languages),
		platforms: ["windows", "mac", "linux"].filter((kind) =>
			platforms.has(kind as GamePlatform),
		) as GamePlatform[],
		prices: (["free", "paid"] as GamePriceFilter[]).filter((kind) =>
			prices.has(kind),
		),
	};
}

export function countActiveGameFilters(filters: GameFilterState): number {
	return Object.values(filters).filter((value) => value !== "").length;
}

/** True when the game's cached metadata satisfies every active filter. */
export function gameMatchesFilters(
	meta: GamingGameMeta | null | undefined,
	filters: GameFilterState,
): boolean {
	if (countActiveGameFilters(filters) === 0) return true;
	if (!meta) return false;
	// Text fields match case-insensitively by substring (v1.8.5): typing "2K"
	// must find "2K", "2K Games" and any other publisher/developer containing
	// it, instead of requiring the exact stored spelling.
	if (filters.type && !matchesText([meta.type], filters.type)) return false;
	if (filters.genre && !matchesText(meta.genres, filters.genre)) return false;
	if (filters.feature && !matchesText(meta.features, filters.feature)) {
		return false;
	}
	if (filters.developer && !matchesText(meta.developers, filters.developer)) {
		return false;
	}
	if (filters.publisher && !matchesText(meta.publishers, filters.publisher)) {
		return false;
	}
	if (filters.language && !matchesText(meta.languages, filters.language)) {
		return false;
	}
	if (filters.platform && !meta.platforms[filters.platform]) return false;
	if (filters.price === "free" && !meta.free) return false;
	if (filters.price === "paid" && meta.free) return false;
	if (filters.release) {
		const released = releaseTime(meta.releaseDate);
		if (released === null) return false;
		const years =
			filters.release === "2y" ? 2 : filters.release === "5y" ? 5 : 10;
		const cutoff = Date.now() - years * 365 * 86_400_000;
		if (released < cutoff) return false;
	}
	return true;
}

/**
 * Case-insensitive substring match over one or more provider values.
 *
 * Provider spellings drift ("2K" vs "2K Games", "Digital Extremes" vs
 * "Digital Extremes, Inc."), so a text filter must search inside the value
 * rather than demand an exact equality. An empty query matches everything.
 */
export function matchesText(
	values: Array<string | null>,
	query: string,
): boolean {
	const needle = query.trim().toLocaleLowerCase();
	if (!needle) return true;
	return values.some(
		(value) =>
			typeof value === "string" &&
			value
				.split(",")
				.some((part) => part.trim().toLocaleLowerCase().includes(needle)),
	);
}

/** Steam's release date is free text; null when it cannot be parsed. */
export function releaseTime(value: string | null | undefined): number | null {
	if (!value) return null;
	const parsed = Date.parse(value);
	if (Number.isFinite(parsed)) return parsed;
	const quarter = /^Q([1-4])\s+(\d{4})$/i.exec(value.trim());
	if (quarter) {
		const month = (Number(quarter[1]) - 1) * 3;
		return Date.UTC(Number(quarter[2]), month, 1);
	}
	return null;
}
