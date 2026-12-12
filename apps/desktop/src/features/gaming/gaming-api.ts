import { ApiException, apiFetch, initCoreBaseUrl } from "@/lib/api/config";
import { getLocalCapability } from "@/lib/api/local-capability";
import {
	readResponseBytes,
	type ByteProgress,
} from "@/features/gaming/read-response-bytes.js";
import type {
	FollowGamingGameInput,
	GamingCacheStats,
	GamingDataDeletionResult,
	GamingDataTarget,
	GamingGame,
	GamingGameDetails,
	GamingIntelligenceList,
	GamingIntelligenceRecord,
	GamingIntelligenceStatus,
	GamingNotesResponse,
	GamingRefreshResult,
	GamingRegionalPrice,
	GamingSavedImage,
	GamingSaveImageInput,
	GamingSearchResponse,
	GamingStatus,
	GenerateGamingIntelligenceInput,
	Job,
	SteamLocalApp,
	SteamLocalImportResult,
	SteamLocalStatus,
	SteamOwnedGamesInput,
	SteamOwnedGamesResult,
	SteamStoreSearchResponse,
} from "@vorynth/types";

/**
 * Gaming client (v1.8.4) — the bundled System Plugin.
 *
 * Every path is served by the local engine; the plugin's Settings toggle is
 * enforced there (routes refuse while it is off).
 */

export function fetchGamingStatus(): Promise<GamingStatus> {
	return apiFetch<GamingStatus>("/gaming/status");
}

export function fetchGamingGames(): Promise<GamingGame[]> {
	return apiFetch<GamingGame[]>("/gaming/games");
}

/** Pin/unpin one followed game (user-owned; survives refresh). */
export function setGamingFavorite(
	appId: string,
	favorite: boolean,
): Promise<GamingGame> {
	return apiFetch<GamingGame>(
		`/gaming/games/${encodeURIComponent(appId)}/favorite`,
		{ method: "PATCH", body: JSON.stringify({ favorite }) },
	);
}

export function searchGamingGames(q: string): Promise<GamingSearchResponse> {
	return apiFetch<GamingSearchResponse>(
		`/gaming/search?q=${encodeURIComponent(q)}`,
	);
}

/** Explicit public Steam Store search (name, AppID, or Steam URL). */
export function searchSteamStore(q: string): Promise<SteamStoreSearchResponse> {
	return apiFetch<SteamStoreSearchResponse>(
		`/gaming/store/search?q=${encodeURIComponent(q)}`,
	);
}

/**
 * Explicit, bounded artwork fetch for one followed game. Import and mount never
 * call this; the engine uses only its fixed Steam-CDN sources (no URL input).
 */
export function refreshGamingArtwork(appId: string): Promise<GamingGame> {
	return apiFetch<GamingGame>(
		`/gaming/games/${encodeURIComponent(appId)}/artwork`,
		{ method: "POST" },
	);
}

/** User-kept note images, newest first (trusted desktop only). */
export function fetchGamingImages(): Promise<GamingSavedImage[]> {
	return apiFetch<GamingSavedImage[]>("/gaming/images");
}

/** Keep one validated image from a cached note (idempotent). */
export function saveGamingImage(
	input: GamingSaveImageInput,
): Promise<GamingSavedImage> {
	return apiFetch<GamingSavedImage>("/gaming/images", {
		method: "POST",
		body: JSON.stringify(input),
	});
}

/** One validated note image's bytes, via the engine proxy (same-origin). */
export async function fetchGamingImageFile(
	url: string,
	onProgress?: (progress: ByteProgress) => void,
): Promise<Blob> {
	const base = await initCoreBaseUrl();
	const capability = getLocalCapability();
	const res = await fetch(
		`${base}/gaming/images/source?url=${encodeURIComponent(url)}`,
		{
			headers: capability
				? { "X-Vorynth-Local-Capability": capability }
				: undefined,
		},
	);
	if (!res.ok) {
		throw new ApiException(
			res.status,
			"the patch-note image could not be downloaded",
		);
	}
	return readResponseBytes(res, onProgress);
}

/** Remove one saved image and its local file. */
export function deleteGamingImage(id: string): Promise<{ removed: boolean }> {
	return apiFetch<{ removed: boolean }>(
		`/gaming/images/${encodeURIComponent(id)}`,
		{ method: "DELETE" },
	);
}

/** Optional documented GetOwnedGames lookup; credentials are request-only. */
export function fetchOwnedGames(
	input: SteamOwnedGamesInput,
): Promise<SteamOwnedGamesResult> {
	return apiFetch<SteamOwnedGamesResult>("/gaming/steam/owned", {
		method: "POST",
		body: JSON.stringify(input),
	});
}

/** The cached account library for one SteamID64 (no Web API key needed). */
export function fetchCachedOwnedGames(
	steamId: string,
): Promise<SteamOwnedGamesResult | null> {
	return apiFetch<SteamOwnedGamesResult | null>(
		`/gaming/steam/owned?steamId=${encodeURIComponent(steamId)}`,
	);
}

/** Forget the cached account library for one SteamID64. */
export function clearOwnedGamesCache(
	steamId: string,
): Promise<{ removed: boolean }> {
	return apiFetch<{ removed: boolean }>(
		`/gaming/steam/owned?steamId=${encodeURIComponent(steamId)}`,
		{ method: "DELETE" },
	);
}

export function followGamingGame(
	input: FollowGamingGameInput,
): Promise<GamingGame> {
	return apiFetch<GamingGame>("/gaming/games", {
		method: "POST",
		body: JSON.stringify(input),
	});
}

export function unfollowGamingGame(
	appId: string,
): Promise<{ removed: boolean }> {
	return apiFetch<{ removed: boolean }>(
		`/gaming/games/${encodeURIComponent(appId)}`,
		{ method: "DELETE" },
	);
}

/** v1.8.5 — Settings: unfollow every game (explicit confirmation required). */
export function unfollowAllGamingGames(): Promise<{ removed: number }> {
	return apiFetch<{ removed: number }>("/gaming/games", { method: "DELETE" });
}

/** v1.8.5 — Steam Store details for a followed game (bounded, public). */
export function fetchGamingGameDetails(
	appId: string,
): Promise<GamingGameDetails | null> {
	return apiFetch<GamingGameDetails | null>(
		`/gaming/games/${encodeURIComponent(appId)}/details`,
	);
}

/** v1.8.6 — one Steam region's public price for a followed game. */
export function fetchGamingGamePrice(
	appId: string,
	region: string,
): Promise<GamingRegionalPrice | null> {
	return apiFetch<GamingRegionalPrice | null>(
		`/gaming/games/${encodeURIComponent(appId)}/price?region=${encodeURIComponent(region)}`,
	);
}

/** v1.8.5 — explicit per-category Gaming data removal (Settings). */
export function deleteGamingData(
	target: GamingDataTarget,
): Promise<GamingDataDeletionResult> {
	return apiFetch<GamingDataDeletionResult>(
		`/gaming/data?target=${encodeURIComponent(target)}`,
		{ method: "DELETE" },
	);
}

export function fetchGamingNotes(
	appId: string,
	refresh = false,
): Promise<GamingNotesResponse> {
	const suffix = refresh ? "?refresh=1" : "";
	return apiFetch<GamingNotesResponse>(
		`/gaming/games/${encodeURIComponent(appId)}/notes${suffix}`,
	);
}

export function refreshGaming(force = false): Promise<GamingRefreshResult> {
	return apiFetch<GamingRefreshResult>(
		`/gaming/refresh${force ? "?force=true" : ""}`,
		{ method: "POST" },
	);
}

/** Force one game's notes to refresh now (the page's Refresh button). */
export function refreshGamingGame(
	appId: string,
): Promise<{ refreshed: boolean }> {
	return apiFetch<{ refreshed: boolean }>(
		`/gaming/games/${encodeURIComponent(appId)}/refresh`,
		{ method: "POST" },
	);
}

export function clearGamingCache(): Promise<GamingCacheStats> {
	return apiFetch<GamingCacheStats>("/gaming/cache", { method: "DELETE" });
}

// ── Optional local Steam mode (v1.8.4) ─────────────────────────────────────

/** Presence + opt-in + scan summary (presence only before opt-in). */
export function fetchSteamStatus(): Promise<SteamLocalStatus> {
	return apiFetch<SteamLocalStatus>("/gaming/steam/status");
}

/** Explicit opt-in — the first time the engine reads library metadata. */
export function enableSteamMode(): Promise<SteamLocalStatus> {
	return apiFetch<SteamLocalStatus>("/gaming/steam/enable", {
		method: "POST",
	});
}

/** Explicit disconnect / manual return to Public mode. */
export function disableSteamMode(): Promise<SteamLocalStatus> {
	return apiFetch<SteamLocalStatus>("/gaming/steam/disable", {
		method: "POST",
	});
}

/** Reviewable installed games (libraryfolders + appmanifest only). */
export function fetchSteamLibrary(force = false): Promise<SteamLocalApp[]> {
	return apiFetch<SteamLocalApp[]>(
		`/gaming/steam/library${force ? "?force=1" : ""}`,
	);
}

/** Local-only title search — never calls Wikidata or Steam. */
export function searchSteamLibrary(q: string): Promise<SteamLocalApp[]> {
	return apiFetch<SteamLocalApp[]>(
		`/gaming/steam/search?q=${encodeURIComponent(q)}`,
	);
}

/** Import selected installed games (no public metadata/notes requests). */
export function importSteamGames(
	appIds: string[],
): Promise<SteamLocalImportResult> {
	return apiFetch<SteamLocalImportResult>("/gaming/steam/import", {
		method: "POST",
		body: JSON.stringify({ appIds }),
	});
}

// Imported local games start with no artwork; a dedicated explicit fetch
// (POST /gaming/games/:appId/artwork) is the only network opt-in.

// ── Dedicated Gaming patch intelligence (v1.8.4) ───────────────────────────

export function fetchGamingIntelligenceStatus(): Promise<GamingIntelligenceStatus> {
	return apiFetch<GamingIntelligenceStatus>("/gaming/intelligence/status");
}

/**
 * Explicit Brief/Summary/Compare generation as a visible background job
 * (v1.8.5). The page never waits on a slow provider, and the result is stored
 * under the same cache key the direct route uses.
 */
export function startGamingIntelligenceJob(
	appId: string,
	input: GenerateGamingIntelligenceInput,
	provider?: string,
): Promise<Job> {
	const qs = provider ? `?provider=${encodeURIComponent(provider)}` : "";
	return apiFetch<Job>(
		`/gaming/games/${encodeURIComponent(appId)}/intelligence/job${qs}`,
		{ method: "POST", body: JSON.stringify(input) },
	);
}

/** Direct generation (kept for callers that explicitly want the record). */
export function generateGamingIntelligence(
	appId: string,
	input: GenerateGamingIntelligenceInput,
	provider?: string,
): Promise<GamingIntelligenceRecord> {
	const qs = provider ? `?provider=${encodeURIComponent(provider)}` : "";
	return apiFetch<GamingIntelligenceRecord>(
		`/gaming/games/${encodeURIComponent(appId)}/intelligence${qs}`,
		{ method: "POST", body: JSON.stringify(input) },
	);
}

export function fetchGamingHistory(
	filters: {
		game?: string;
		provider?: string;
		kind?: string;
	} = {},
): Promise<GamingIntelligenceList> {
	const params = new URLSearchParams();
	if (filters.game?.trim()) params.set("game", filters.game.trim());
	if (filters.provider?.trim()) params.set("provider", filters.provider.trim());
	if (filters.kind?.trim()) params.set("kind", filters.kind.trim());
	const qs = params.toString();
	return apiFetch<GamingIntelligenceList>(
		`/gaming/history${qs ? `?${qs}` : ""}`,
	);
}

export async function fetchGamingHistoryEntry(
	id: string,
): Promise<GamingIntelligenceRecord | null> {
	try {
		return await apiFetch<GamingIntelligenceRecord>(
			`/gaming/history/${encodeURIComponent(id)}`,
		);
	} catch (err) {
		if (err instanceof ApiException && err.status === 404) return null;
		throw err;
	}
}
