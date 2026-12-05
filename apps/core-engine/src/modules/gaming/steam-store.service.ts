import {
	BadRequestException,
	ConflictException,
	Inject,
	Injectable,
	Optional,
	ServiceUnavailableException,
} from "@nestjs/common";
import { eq } from "drizzle-orm";
import type {
	SteamOwnedGame,
	SteamOwnedGamesInput,
	SteamOwnedGamesResult,
	SteamStoreSearchResponse,
	SteamStoreSearchResult,
} from "@vorynth/types";
import { DatabaseService } from "../../db/database.service.js";
import { gamingOwnedCache } from "../../db/schema.js";
import { sanitizeGamingTitle } from "./gaming.sanitize.js";

/**
 * Steam Store search + optional GetOwnedGames (v1.8.4).
 *
 * Store search reads Valve's public store search page
 * (`store.steampowered.com/search`) and a single app page, with:
 * - a fixed host allowlist (store host for HTML, `*.steamstatic.com` for images),
 * - a 5 MB HTML cap, 15 s timeout, 1 request per 1.5 s, a daily cap,
 * - a bounded parser (max 20 results), in-memory cache and coalescing.
 *
 * It never calls SteamDB, never presents Wikidata as Steam data, and never
 * writes store results to the DB. Following a result is a separate explicit
 * action.
 *
 * GetOwnedGames is Valve's documented Web API (`IPlayerService/GetOwnedGames`):
 * it proves **library membership**, not payment. The user-supplied key/SteamID64
 * are used for one request and never stored/logged.
 */

const SEARCH_HOST = "store.steampowered.com";
const API_HOST = "api.steampowered.com";
const IMAGE_HOST_SUFFIX = ".steamstatic.com";
const USER_AGENT =
	"Mozilla/5.0 (compatible; Vorynth/1.8; +https://github.com/omidnw/vorynth)";
const TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 5 * 1024 * 1024;
const MAX_RESULTS = 20;
const MAX_QUERY_LENGTH = 200;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 50;
const MIN_SPACING_MS = 1_500;
const DAILY_CAP = 500;
const APP_ID_RE = /^\d{1,10}$/;
/** Bound the account-library payload so a huge account stays manageable. */
const MAX_OWNED_GAMES = 5_000;
const OWNED_NOTE =
	"In Steam Library means the game is visible in the account's game list; it does not prove a purchase.";

/** Shape-check a cached list before it reaches the UI. */
function normalizeOwnedGames(value: unknown): SteamOwnedGame[] {
	if (!Array.isArray(value)) return [];
	const out: SteamOwnedGame[] = [];
	for (const entry of value) {
		if (!entry || typeof entry !== "object") continue;
		const record = entry as {
			appId?: unknown;
			name?: unknown;
			playtimeForever?: unknown;
		};
		if (typeof record.appId !== "string" || !APP_ID_RE.test(record.appId)) {
			continue;
		}
		out.push({
			appId: record.appId,
			name:
				typeof record.name === "string" ? sanitizeGamingTitle(record.name) : "",
			playtimeForever:
				typeof record.playtimeForever === "number" &&
				Number.isFinite(record.playtimeForever)
					? Math.max(0, Math.trunc(record.playtimeForever))
					: null,
		});
		if (out.length >= MAX_OWNED_GAMES) break;
	}
	return out;
}

interface OwnedGamesBody {
	response?: {
		game_count?: number;
		games?: Array<{
			appid?: number;
			name?: string;
			playtime_forever?: number;
		}>;
	};
}

export interface SteamStoreOptions {
	/** Test hook — 0 disables request spacing. */
	minSpacingMs?: number;
}

@Injectable()
export class SteamStoreService {
	private readonly fetchImpl: typeof fetch;
	private readonly now: () => number;
	private readonly minSpacingMs: number;
	private readonly cache = new Map<
		string,
		{ expiresAt: number; value: SteamStoreSearchResponse }
	>();
	private readonly inFlight = new Map<
		string,
		Promise<SteamStoreSearchResponse>
	>();
	private nextRequestAt = 0;
	private requestDay = "";
	private requestsToday = 0;

	constructor(
		@Optional() fetchImpl?: typeof fetch,
		@Optional() now?: () => number,
		@Optional() options: SteamStoreOptions = {},
		@Optional()
		@Inject(DatabaseService)
		private readonly db?: DatabaseService,
	) {
		this.fetchImpl = fetchImpl ?? fetch;
		this.now = now ?? Date.now;
		this.minSpacingMs = options?.minSpacingMs ?? MIN_SPACING_MS;
	}

	async search(rawQuery: string): Promise<SteamStoreSearchResponse> {
		const query = (rawQuery ?? "").trim();
		if (!query || query.length > MAX_QUERY_LENGTH) {
			throw new BadRequestException(
				"gaming: enter a game name, AppID, or Steam store URL",
			);
		}
		const key = query.toLowerCase();
		const cached = this.cache.get(key);
		if (cached && cached.expiresAt > this.now()) return cached.value;
		const pending = this.inFlight.get(key);
		if (pending) return pending;

		const task = this.runSearch(query)
			.then((value) => {
				this.cache.set(key, {
					expiresAt: this.now() + CACHE_TTL_MS,
					value,
				});
				while (this.cache.size > CACHE_MAX) {
					const oldest = this.cache.keys().next().value;
					if (oldest === undefined) break;
					this.cache.delete(oldest);
				}
				return value;
			})
			.finally(() => this.inFlight.delete(key));
		this.inFlight.set(key, task);
		return task;
	}

	async ownedGames(
		input: SteamOwnedGamesInput,
	): Promise<SteamOwnedGamesResult> {
		const apiKey = (input?.apiKey ?? "").trim();
		const steamId = (input?.steamId ?? "").trim();
		if (!apiKey || apiKey.length > 200 || /\s/.test(apiKey)) {
			throw new BadRequestException(
				"gaming: a valid Steam Web API key is required",
			);
		}
		if (!/^\d{17}$/.test(steamId)) {
			throw new BadRequestException("gaming: SteamID64 must be 17 digits");
		}

		const url = new URL(`https://${API_HOST}/IPlayerService/GetOwnedGames/v1/`);
		url.searchParams.set("key", apiKey);
		url.searchParams.set("steamid", steamId);
		url.searchParams.set("include_appinfo", "1");
		url.searchParams.set("include_played_free_games", "1");
		url.searchParams.set("format", "json");

		await this.beforeRequest();
		let body: OwnedGamesBody;
		try {
			const res = await this.fetchImpl(url.toString(), {
				headers: { "user-agent": USER_AGENT, accept: "application/json" },
				redirect: "follow",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			// Never echo the URL or key; only the status is reported.
			if (res.status === 401 || res.status === 403) {
				throw new ConflictException({
					code: "STEAM_OWNED_UNAUTHORIZED",
					message:
						"Steam rejected that key or the library is not visible. Check the Web API key and public game details.",
				});
			}
			if (!res.ok) {
				throw new ServiceUnavailableException({
					code: "STEAM_OWNED_UNAVAILABLE",
					message: "Steam did not return your library right now.",
				});
			}
			body = (await res.json()) as OwnedGamesBody;
		} catch (err) {
			if (
				err instanceof ConflictException ||
				err instanceof ServiceUnavailableException
			) {
				throw err;
			}
			throw new ServiceUnavailableException({
				code: "STEAM_OWNED_UNAVAILABLE",
				message: "Steam did not return your library right now.",
			});
		}

		const seen = new Set<string>();
		const games = (body.response?.games ?? [])
			.map((game) => {
				const appId =
					typeof game.appid === "number" && game.appid > 0
						? String(game.appid)
						: null;
				if (!appId || !APP_ID_RE.test(appId) || seen.has(appId)) return null;
				seen.add(appId);
				return {
					appId,
					name: sanitizeGamingTitle(game.name ?? ""),
					playtimeForever:
						typeof game.playtime_forever === "number"
							? Math.max(0, Math.trunc(game.playtime_forever))
							: null,
				};
			})
			.filter((game): game is NonNullable<typeof game> => game !== null)
			.slice(0, MAX_OWNED_GAMES);
		const appIds = games.map((game) => game.appId);
		const count = body.response?.game_count ?? appIds.length;
		const fetchedAt = this.now();
		await this.cacheOwnedGames(steamId, games, count, fetchedAt);
		return {
			appIds,
			games,
			count,
			source: "steam-web-api",
			note: OWNED_NOTE,
			fetchedAt,
			fromCache: false,
		};
	}

	/**
	 * The last successfully loaded account library for a SteamID64 (v1.8.4).
	 * Served without any Valve request so My Library does not need the Web API
	 * key on every launch; Refresh replaces it.
	 */
	async cachedOwnedGames(
		steamIdParam: string,
	): Promise<SteamOwnedGamesResult | null> {
		const steamId = (steamIdParam ?? "").trim();
		if (!/^\d{17}$/.test(steamId) || !this.db) return null;
		const rows = await this.db.db
			.select()
			.from(gamingOwnedCache)
			.where(eq(gamingOwnedCache.steamId, steamId))
			.limit(1);
		const row = rows[0];
		if (!row) return null;
		const games = normalizeOwnedGames(row.games);
		return {
			appIds: games.map((game) => game.appId),
			games,
			count: row.gameCount,
			source: "steam-web-api",
			note: OWNED_NOTE,
			fetchedAt: row.fetchedAt.getTime(),
			fromCache: true,
		};
	}

	/** Forget the cached account library for one SteamID64. */
	async clearOwnedCache(steamIdParam: string): Promise<{ removed: boolean }> {
		const steamId = (steamIdParam ?? "").trim();
		if (!/^\d{17}$/.test(steamId) || !this.db) return { removed: false };
		const rows = await this.db.db
			.select({ steamId: gamingOwnedCache.steamId })
			.from(gamingOwnedCache)
			.where(eq(gamingOwnedCache.steamId, steamId))
			.limit(1);
		if (rows.length === 0) return { removed: false };
		await this.db.db
			.delete(gamingOwnedCache)
			.where(eq(gamingOwnedCache.steamId, steamId))
			.run();
		return { removed: true };
	}

	private async cacheOwnedGames(
		steamId: string,
		games: SteamOwnedGame[],
		count: number,
		fetchedAt: number,
	): Promise<void> {
		if (!this.db) return;
		await this.db.db
			.insert(gamingOwnedCache)
			.values({
				steamId,
				games,
				gameCount: count,
				fetchedAt: new Date(fetchedAt),
			})
			.onConflictDoUpdate({
				target: gamingOwnedCache.steamId,
				set: {
					games,
					gameCount: count,
					fetchedAt: new Date(fetchedAt),
				},
			})
			.run();
	}

	// ── Search pipeline ──────────────────────────────────────────────────────

	private async runSearch(query: string): Promise<SteamStoreSearchResponse> {
		const appId = /^\d{1,10}$/.test(query)
			? query
			: (extractAppId(query) ?? null);
		if (appId) {
			const result = await this.getApp(appId);
			return {
				query,
				results: result ? [result] : [],
				source: "steam-store",
				unavailable: result === null,
				attribution: "Store results from Steam (Valve Corporation).",
			};
		}

		const url = new URL(`https://${SEARCH_HOST}/search/`);
		url.searchParams.set("term", query);
		url.searchParams.set("l", "english");
		url.searchParams.set("cc", "US");
		const html = await this.getHtml(url);
		if (html === null) {
			return {
				query,
				results: [],
				source: "steam-store",
				unavailable: true,
				attribution: "Store results from Steam (Valve Corporation).",
			};
		}
		return {
			query,
			results: parseSearchResults(html),
			source: "steam-store",
			unavailable: false,
			attribution: "Store results from Steam (Valve Corporation).",
		};
	}

	private async getApp(appId: string): Promise<SteamStoreSearchResult | null> {
		const url = new URL(`https://${SEARCH_HOST}/app/${appId}/`);
		url.searchParams.set("l", "english");
		url.searchParams.set("cc", "US");
		const html = await this.getHtml(url);
		const storeUrl = `https://store.steampowered.com/app/${appId}/`;
		if (html === null) {
			// Explicit AppID fallback: no invented title, clearly manual.
			return {
				provider: "steam",
				appId,
				title: `Steam app ${appId}`,
				imageUrl: null,
				storeUrl,
				source: "manual",
			};
		}
		const ogTitle = matchMeta(html, "og:title");
		const pageTitle = matchTitle(html);
		const title =
			sanitizeGamingTitle(
				(ogTitle ?? pageTitle ?? "").replace(/\s+on\s+Steam\s*$/i, ""),
			) || `Steam app ${appId}`;
		const image = matchMeta(html, "og:image");
		return {
			provider: "steam",
			appId,
			title,
			imageUrl: image && isAllowedImage(image) ? image : null,
			storeUrl,
			source: "steam-store",
		};
	}

	private async getHtml(url: URL): Promise<string | null> {
		await this.beforeRequest();
		try {
			const res = await this.fetchImpl(url.toString(), {
				headers: { "user-agent": USER_AGENT, accept: "text/html" },
				redirect: "follow",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			if (!res.ok) return null;
			const body = await res.text();
			if (body.length > MAX_HTML_BYTES) return null;
			return body;
		} catch {
			return null;
		}
	}

	/** Serialize store requests (also protects GetOwnedGames). */
	private async beforeRequest(): Promise<void> {
		const now = this.now();
		const day = new Date(now).toISOString().slice(0, 10);
		if (this.requestDay !== day) {
			this.requestDay = day;
			this.requestsToday = 0;
		}
		if (this.requestsToday >= DAILY_CAP) {
			throw new ServiceUnavailableException({
				code: "STEAM_STORE_DAILY_CAP",
				message: "Daily Steam Store request limit reached.",
			});
		}
		const wait = this.nextRequestAt - now;
		if (wait > 0) {
			await new Promise((resolve) => setTimeout(resolve, wait));
		}
		this.nextRequestAt = this.now() + this.minSpacingMs;
		this.requestsToday += 1;
	}
}

function extractAppId(query: string): string | null {
	const match = /\/app\/(\d{1,10})(?:[/?#]|$)/i.exec(query);
	return match?.[1] ?? null;
}

function isAllowedImage(url: string): boolean {
	try {
		const parsed = new URL(url);
		return (
			parsed.protocol === "https:" &&
			(parsed.hostname === "steamstatic.com" ||
				parsed.hostname.endsWith(IMAGE_HOST_SUFFIX))
		);
	} catch {
		return false;
	}
}

function matchMeta(
	html: string,
	property: "og:title" | "og:image",
): string | null {
	for (const tag of html.matchAll(/<meta\b[^>]{0,4096}>/gi)) {
		let foundProperty: string | undefined;
		let content: string | undefined;
		for (const attr of tag[0].matchAll(
			/\s+(property|name|content)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
		)) {
			const key = attr[1]?.toLowerCase();
			const value = attr[2] ?? attr[3];
			if (key === "content") content ??= value;
			else foundProperty ??= value?.toLowerCase();
		}
		if (foundProperty === property && content?.trim()) return content.trim();
	}
	return null;
}

function matchTitle(html: string): string | null {
	const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
	return match?.[1]?.trim() || null;
}

/** Bounded parse of Steam's public search result rows. */
export function parseSearchResults(html: string): SteamStoreSearchResult[] {
	const chunks = html.split('data-ds-appid="').slice(1, MAX_RESULTS * 3);
	const out: SteamStoreSearchResult[] = [];
	const seen = new Set<string>();
	for (const raw of chunks) {
		const appId = /^(\d{1,10})/.exec(raw)?.[1];
		if (!appId || !APP_ID_RE.test(appId) || seen.has(appId)) continue;
		const segment = raw.slice(0, 6_000);
		const titleMatch =
			/<span[^>]*class=["'][^"']*\btitle\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i.exec(
				segment,
			);
		const title = sanitizeGamingTitle(
			(titleMatch?.[1] ?? "").replace(/<[^>]*>/g, ""),
		);
		if (!title) continue;
		const imageMatch = /<img[^>]+src=["']([^"']+)["']/i.exec(segment);
		const image = imageMatch?.[1] ?? null;
		seen.add(appId);
		out.push({
			provider: "steam",
			appId,
			title,
			imageUrl: image && isAllowedImage(image) ? image : null,
			storeUrl: `https://store.steampowered.com/app/${appId}/`,
			source: "steam-store",
		});
		if (out.length >= MAX_RESULTS) break;
	}
	return out;
}
