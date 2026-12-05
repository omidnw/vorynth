import type { GamingSearchResult } from "@vorynth/types";

/**
 * Game discovery contract (v1.8.4).
 *
 * Discovery answers one question: "which Steam AppID is this title?" It is
 * deliberately separate from the notes provider (Steam): discovery can be
 * swapped or extended (Wikidata ships) without touching notes, caching, or the
 * UI. Discovery results are always presented as a list — never auto-followed —
 * so the user can disambiguate DLC, a film, a series, or a same-named game.
 */
export interface GamingDiscoveryGame {
	/** The discovery source's stable item id (Wikidata Q…). */
	entityId: string;
	appId: string;
	title: string;
	/** Short source description ("2023 video game"), used for disambiguation. */
	description: string | null;
	publisher: string | null;
	developer: string | null;
}

export interface GamingDiscovery {
	readonly id: "wikidata";
	readonly label: string;
	/** Citation line the UI must show for discovery results. */
	readonly attribution: string;
	/** Throws when the source is unreachable; returns [] for no matches. */
	searchByTitle(query: string): Promise<GamingSearchResult[]>;
	/** Re-verify one item and return its identity (null = not a game/item). */
	getGame(entityId: string): Promise<GamingDiscoveryGame | null>;
	/**
	 * Resolve a Steam AppID to its game (v1.8.4) — used when the user adds a
	 * game by AppID so the name/publisher/artwork can load too. Null when no
	 * eligible item exists; callers keep a neutral fallback.
	 */
	getGameByAppId(appId: string): Promise<GamingDiscoveryGame | null>;
}
