import {
	BadRequestException,
	ConflictException,
	Inject,
	Injectable,
	Optional,
	ServiceUnavailableException,
} from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import type {
	GamingDescriptionBlock,
	GamingGameDetails,
	GamingRegionalPrice,
	SteamOwnedGame,
	SteamOwnedGamesInput,
	SteamOwnedGamesResult,
	SteamStoreSearchResponse,
	SteamStoreSearchResult,
} from "@vorynth/types";
import { DatabaseService } from "../../db/database.service.js";
import { gamingAppDetails, gamingOwnedCache } from "../../db/schema.js";
import { sanitizeGamingText, sanitizeGamingTitle } from "./gaming.sanitize.js";
import { parseSteamLanguageSupport, toGameMeta } from "./gaming-meta.js";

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
const MAX_DETAILS_BYTES = 1024 * 1024;
const MAX_RESULTS = 20;
const MAX_QUERY_LENGTH = 200;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 50;
const PRICE_CACHE_TTL_MS = 30 * 60 * 1000;
const PRICE_UNAVAILABLE_TTL_MS = 5 * 60 * 1000;
const PRICE_CACHE_MAX = 200;
const MIN_SPACING_MS = 1_500;
const DAILY_CAP = 500;
const APP_ID_RE = /^\d{1,10}$/;
/** About-description parsing budgets (HTML is untrusted provider content). */
const MAX_DESCRIPTION_HTML = 40_000;
const MAX_DESCRIPTION_TEXT = 20_000;
const MAX_DESCRIPTION_MEDIA = 24;
const MAX_DESCRIPTION_BLOCKS = 90;
/** Steam's `cc` is a two-letter country code. */
const REGION_RE = /^[A-Za-z]{2}$/;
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
	private readonly detailsCache = new Map<
		string,
		{ expiresAt: number; value: GamingGameDetails }
	>();
	private readonly priceCache = new Map<
		string,
		{ expiresAt: number; value: GamingRegionalPrice }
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
		const enriched = await this.withLibraryDetails(games);
		return {
			appIds,
			games: enriched,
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
		const games = await this.withLibraryDetails(normalizeOwnedGames(row.games));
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

	/**
	 * Public Steam Store app details (v1.8.5).
	 *
	 * Uses Valve's public `api/appdetails` JSON (no key, no account) and
	 * normalizes it into a bounded, display-only payload. Nothing is invented:
	 * absent or malformed fields stay null/empty. In-memory cached for 10
	 * minutes and serialized through the same request spacing/daily cap as
	 * store search. Returns null when Steam is unreachable or the app is
	 * unavailable.
	 */
	async appDetails(appIdParam: string): Promise<GamingGameDetails | null> {
		const appId = (appIdParam ?? "").trim();
		if (!APP_ID_RE.test(appId)) return null;
		const cached = this.detailsCache.get(appId);
		if (cached && cached.expiresAt > this.now()) return cached.value;

		const data = await this.fetchAppDetailsData(appId, "US");
		if (!data) return null;
		const value = normalizeAppDetails(appId, data, this.now());
		this.detailsCache.set(appId, {
			expiresAt: this.now() + CACHE_TTL_MS,
			value,
		});
		while (this.detailsCache.size > CACHE_MAX) {
			const oldest = this.detailsCache.keys().next().value;
			if (oldest === undefined) break;
			this.detailsCache.delete(oldest);
		}
		return value;
	}

	/**
	 * One Steam region's public price for an app (v1.8.6). The `appdetails`
	 * endpoint is region-scoped, so the Details panel requests the regions it
	 * wants and this method caches each `app:region` result. `available: false`
	 * means Steam did not sell the app there (or returned no price).
	 */
	async appPrice(
		appIdParam: string,
		regionParam: string,
	): Promise<GamingRegionalPrice | null> {
		const appId = (appIdParam ?? "").trim();
		if (!APP_ID_RE.test(appId)) return null;
		const region = (regionParam ?? "").trim().toUpperCase();
		if (!REGION_RE.test(region)) return null;
		const key = `${appId}:${region}`;
		const cached = this.priceCache.get(key);
		if (cached && cached.expiresAt > this.now()) return cached.value;

		const data = await this.fetchAppDetailsData(appId, region);
		const record = isPlainObject(data) ? data : null;
		const price =
			record && isPlainObject(record.price_overview)
				? record.price_overview
				: null;
		const isFree = record?.is_free === true;
		const value: GamingRegionalPrice = {
			appId,
			region,
			currency: price ? text(price.currency, 8) : null,
			initial: price ? finiteNumber(price.initial, 0) : null,
			initialFormatted: price ? text(price.initial_formatted, 120) : null,
			final: price ? finiteNumber(price.final, 0) : null,
			discountPercent: price
				? Math.max(0, finiteNumber(price.discount_percent, 0))
				: 0,
			formatted: price ? text(price.final_formatted, 120) : null,
			isFree,
			available: Boolean(price) || isFree,
			fetchedAt: this.now(),
		};
		this.priceCache.set(key, {
			expiresAt:
				this.now() +
				(value.available ? PRICE_CACHE_TTL_MS : PRICE_UNAVAILABLE_TTL_MS),
			value,
		});
		while (this.priceCache.size > PRICE_CACHE_MAX) {
			const oldest = this.priceCache.keys().next().value;
			if (oldest === undefined) break;
			this.priceCache.delete(oldest);
		}
		return value;
	}

	/** Fetch Steam's raw appdetails `data` for one region (or null). */
	private async fetchAppDetailsData(
		appId: string,
		region: string,
	): Promise<unknown | null> {
		const url = new URL(`https://${SEARCH_HOST}/api/appdetails`);
		url.searchParams.set("appids", appId);
		url.searchParams.set("l", "english");
		url.searchParams.set("cc", region);
		await this.beforeRequest();
		try {
			const res = await this.fetchImpl(url.toString(), {
				headers: { "user-agent": USER_AGENT, accept: "application/json" },
				redirect: "follow",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			if (!res.ok) return null;
			const text = await res.text();
			if (text.length > MAX_DETAILS_BYTES) return null;
			const body = JSON.parse(text) as Record<
				string,
				{ success?: boolean; data?: unknown }
			>;
			const entry = body?.[appId];
			return entry?.success && entry.data && typeof entry.data === "object"
				? entry.data
				: null;
		} catch {
			return null;
		}
	}

	/** Overlay cached release/genres so My Library can sort/filter them. */
	private async withLibraryDetails(
		games: SteamOwnedGame[],
	): Promise<SteamOwnedGame[]> {
		if (!this.db || games.length === 0) return games;
		const ids = games.map((game) => game.appId);
		const rows = await this.db.db
			.select({
				appId: gamingAppDetails.appId,
				payload: gamingAppDetails.payload,
			})
			.from(gamingAppDetails)
			.where(inArray(gamingAppDetails.appId, ids));
		const byId = new Map(rows.map((row) => [row.appId, row.payload]));
		return games.map((game) => {
			const details = byId.get(game.appId);
			return details
				? {
						...game,
						releaseDate: details.releaseDate,
						genres: details.genres,
						meta: toGameMeta(details),
					}
				: game;
		});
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

// ── app details normalization (v1.8.5) ────────────────────────────────────

function normalizeAppDetails(
	appId: string,
	raw: unknown,
	now: number,
): GamingGameDetails {
	const data = isPlainObject(raw) ? raw : {};
	const platforms = isPlainObject(data.platforms) ? data.platforms : {};
	const price = isPlainObject(data.price_overview) ? data.price_overview : null;
	const metacritic = isPlainObject(data.metacritic) ? data.metacritic : null;
	const releaseDate = isPlainObject(data.release_date) ? data.release_date : {};
	const recommendations = isPlainObject(data.recommendations)
		? data.recommendations
		: null;
	const supportInfo = isPlainObject(data.support_info)
		? data.support_info
		: null;
	const contentDescriptors = isPlainObject(data.content_descriptors)
		? data.content_descriptors
		: null;
	const achievements = isPlainObject(data.achievements)
		? data.achievements
		: null;
	const genres = namedList(data.genres);
	const screenshotUrls = listOfObjects(data.screenshots)
		.map((entry) => text(entry.path_full, 2048))
		.filter((url) => Boolean(url) && isAllowedImage(url!));
	const dlcIds = Array.isArray(data.dlc)
		? data.dlc
				.map((id) => Number(id))
				.filter((id) => Number.isInteger(id) && id > 0)
				.slice(0, 50)
				.map(String)
		: [];
	const supportedLanguages = text(data.supported_languages, 4000);
	// Keep the raw marketing HTML long enough to reach media near the end;
	// the ordered blocks below are what the reader renders.
	const aboutHtml = text(data.about_the_game, MAX_DESCRIPTION_HTML);
	const detailedHtml = text(data.detailed_description, MAX_DESCRIPTION_HTML);

	return {
		appId,
		name: sanitizeGamingTitle(text(data.name, 300)) || `Steam app ${appId}`,
		type: text(data.type, 40),
		shortDescription:
			sanitizeGamingText(text(data.short_description, 2000)) || null,
		aboutTheGame: sanitizeGamingText(aboutHtml, 12_000) || null,
		descriptionBlocks: parseDescriptionBlocks(aboutHtml ?? detailedHtml),
		detailedDescription: sanitizeGamingText(detailedHtml, 12_000) || null,
		developers: stringList(data.developers, 12, 120),
		publishers: stringList(data.publishers, 12, 120),
		genres,
		categories: namedList(data.categories),
		releaseDate: text(releaseDate.date, 80),
		comingSoon: releaseDate.coming_soon === true,
		platforms: {
			windows: platforms.windows === true,
			mac: platforms.mac === true,
			linux: platforms.linux === true,
		},
		price: price
			? {
					currency: text(price.currency, 8) ?? "",
					initial: finiteNumber(price.initial, 0),
					final: finiteNumber(price.final, 0),
					discountPercent: Math.max(0, finiteNumber(price.discount_percent, 0)),
					formatted: text(price.final_formatted, 120) ?? "",
					initialFormatted: text(price.initial_formatted, 120),
				}
			: null,
		isFree: data.is_free === true,
		metacritic: metacritic
			? {
					score: finiteNumber(metacritic.score, 0),
					url: safeWebUrl(metacritic.url),
				}
			: null,
		recommendations: recommendations
			? Math.max(0, Math.trunc(finiteNumber(recommendations.total, 0)))
			: null,
		website: safeWebUrl(data.website),
		supportedLanguages,
		headerImage: safeSteamImage(data.header_image),
		backgroundImage: safeSteamImage(data.background_raw ?? data.background),
		capsuleImage: safeSteamImage(data.capsule_imagev5 ?? data.capsule_image),
		screenshots: screenshotUrls.slice(0, 8) as string[],
		movies: listOfObjects(data.movies)
			.slice(0, 6)
			.map((entry) => {
				const webm = isPlainObject(entry.webm)
					? text(entry.webm.max, 2048)
					: null;
				const mp4 = isPlainObject(entry.mp4) ? text(entry.mp4.max, 2048) : null;
				// Modern Steam trailers expose HLS/DASH only; HLS plays natively
				// in the macOS webview, so keep both validated.
				const hls = text(entry.hls_h264, 2048);
				const dash = text(entry.dash_h264 ?? entry.dash_av1, 2048);
				return {
					name: text(entry.name, 200) ?? "",
					thumbnail: safeSteamImage(entry.thumbnail),
					webm: webm && isAllowedImage(webm) ? webm : null,
					mp4: mp4 && isAllowedImage(mp4) ? mp4 : null,
					hls: hls && isAllowedImage(hls) ? hls : null,
					dash: dash && isAllowedImage(dash) ? dash : null,
				};
			}),
		requiredAge: Math.max(0, Math.trunc(finiteNumber(data.required_age, 0))),
		controllerSupport:
			data.controller_support === "full" ||
			data.controller_support === "partial"
				? data.controller_support
				: null,
		achievements: achievements
			? Math.max(0, Math.trunc(finiteNumber(achievements.total, 0)))
			: null,
		dlcIds,
		languageSupport: parseSteamLanguageSupport(supportedLanguages),
		requirements: {
			windows: normalizeRequirementsBlock(data.pc_requirements),
			mac: normalizeRequirementsBlock(data.mac_requirements),
			linux: normalizeRequirementsBlock(data.linux_requirements),
		},
		support: supportInfo
			? {
					url: safeWebUrl(supportInfo.url),
					email: text(supportInfo.email, 200),
				}
			: undefined,
		ratings: normalizeRatings(data.ratings),
		contentDescriptorNotes: contentDescriptors
			? text(contentDescriptors.notes, 1000)
			: null,
		legalNotice: htmlToText(text(data.legal_notice, 4000)),
		drmNotice: htmlToText(text(data.drm_notice, 2000)),
		accountNotice: htmlToText(text(data.ext_user_account_notice, 2000)),
		editions: normalizeEditions(data.packages, data.package_groups),
		fetchedAt: now,
		// v1.8.6 — bump when the normalized payload gains required fields so
		// old DB cache rows are refreshed instead of shown partially.
		// Keep in sync with DETAILS_VERSION in gaming.service.ts.
		detailsVersion: 4,
	};
}

/** Steam requirement blocks are HTML with the Minimum/Recommended labels. */
function normalizeRequirementsBlock(raw: unknown): string | null {
	if (!isPlainObject(raw)) return null;
	const parts = [raw.minimum, raw.recommended]
		.map((value) => htmlToText(text(value, 4000)))
		.filter((value): value is string => Boolean(value));
	return parts.length > 0 ? parts.join("\n\n") : null;
}

/**
 * Parse Steam's marketing description into ordered text/media blocks.
 *
 * Steam's `about_the_game` interleaves paragraphs with `<img>` elements (often
 * GIF/WebP) and silent looping `<video>` elements whose sources live on its
 * CDN. The plain-text fields intentionally drop markup, so those media pieces
 * are extracted here, allowlisted (https Steam CDN only) and kept in document
 * order — the reader can then show and save them where they belong.
 */
function parseDescriptionBlocks(html: string | null): GamingDescriptionBlock[] {
	if (!html) return [];
	const source = html.slice(0, MAX_DESCRIPTION_HTML);
	const blocks: GamingDescriptionBlock[] = [];
	let cursor = 0;
	let textBudget = MAX_DESCRIPTION_TEXT;
	let mediaCount = 0;

	const pushText = (chunk: string) => {
		if (textBudget <= 0 || blocks.length >= MAX_DESCRIPTION_BLOCKS) return;
		const text = sanitizeGamingText(
			chunk,
			Math.min(MAX_DESCRIPTION_TEXT, textBudget),
		);
		if (!text) return;
		blocks.push({ type: "text", text });
		textBudget -= text.length;
	};

	const media = /<video\b([^>]*)>([\s\S]*?)<\/video\s*>|<img\b([^>]*?)\/?>/gi;
	let match: RegExpExecArray | null;
	while (
		(match = media.exec(source)) &&
		blocks.length < MAX_DESCRIPTION_BLOCKS
	) {
		pushText(source.slice(cursor, match.index));
		cursor = match.index + match[0].length;
		const isVideo = match[0].toLowerCase().startsWith("<video");
		const attrs = (isVideo ? match[1] : match[3]) ?? "";
		if (!isVideo) {
			if (mediaCount >= MAX_DESCRIPTION_MEDIA) continue;
			const url = steamMediaUrl(readHtmlAttribute(attrs, "src"));
			if (!url) continue;
			blocks.push({ type: "image", url });
			mediaCount += 1;
			continue;
		}
		if (mediaCount >= MAX_DESCRIPTION_MEDIA) continue;
		const candidates = videoSourceCandidates(attrs, match[2] ?? "");
		const mp4 = pickVideoSource(candidates, "mp4");
		const webm = pickVideoSource(candidates, "webm");
		if (!mp4 && !webm) continue;
		blocks.push({
			type: "video",
			mp4,
			webm,
			poster: steamMediaUrl(readHtmlAttribute(attrs, "poster")),
		});
		mediaCount += 1;
	}
	pushText(source.slice(cursor));
	return blocks;
}

/** Read one HTML attribute, quoted or bare; entities are decoded. */
function readHtmlAttribute(attrs: string, name: string): string | null {
	const attributes =
		/(?:^|\s)([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
	for (const match of attrs.matchAll(attributes)) {
		if (match[1]?.toLowerCase() !== name) continue;
		const value = (match[2] ?? match[3] ?? match[4] ?? "")
			.replace(/&amp;/gi, "&")
			.trim();
		return value || null;
	}
	return null;
}

/** Only https URLs on Steam's own CDN may be shown or saved. */
function steamMediaUrl(raw: string | null): string | null {
	return raw && isAllowedImage(raw) ? raw : null;
}

interface VideoSourceCandidate {
	src: string;
	type: string | null;
}

function videoSourceCandidates(
	videoAttrs: string,
	inner: string,
): VideoSourceCandidate[] {
	const out: VideoSourceCandidate[] = [];
	const direct = steamMediaUrl(readHtmlAttribute(videoAttrs, "src"));
	if (direct) {
		out.push({
			src: direct,
			type: readHtmlAttribute(videoAttrs, "type"),
		});
	}
	const source = /<source\b([^>]*)>/gi;
	let match: RegExpExecArray | null;
	while ((match = source.exec(inner))) {
		const attrs = match[1] ?? "";
		const src = steamMediaUrl(readHtmlAttribute(attrs, "src"));
		if (src) {
			out.push({ src, type: readHtmlAttribute(attrs, "type") });
		}
	}
	return out;
}

function pickVideoSource(
	candidates: VideoSourceCandidate[],
	kind: "mp4" | "webm",
): string | null {
	const extension = kind === "mp4" ? /\.mp4(?:[?#]|$)/i : /\.webm(?:[?#]|$)/i;
	for (const candidate of candidates) {
		const type = candidate.type?.toLowerCase() ?? "";
		if (type.includes(kind) || extension.test(candidate.src)) {
			return candidate.src;
		}
	}
	return null;
}

function normalizeRatings(
	raw: unknown,
): Array<{ board: string; rating: string }> {
	if (!isPlainObject(raw)) return [];
	const out: Array<{ board: string; rating: string }> = [];
	for (const [board, entry] of Object.entries(raw)) {
		if (!isPlainObject(entry)) continue;
		const rating = text(entry.rating, 80);
		if (rating) out.push({ board: board.toUpperCase(), rating });
		if (out.length >= 10) break;
	}
	return out;
}

/** Purchase options Steam lists for the default region (edition names). */
function normalizeEditions(
	packages: unknown,
	packageGroups: unknown,
): string[] {
	const out: string[] = [];
	const push = (value: string | null) => {
		if (value && !out.includes(value)) out.push(value);
	};
	if (Array.isArray(packages)) {
		for (const group of packages) {
			if (!Array.isArray(group)) continue;
			for (const option of group) push(text(option, 200));
		}
	}
	if (out.length === 0 && Array.isArray(packageGroups)) {
		for (const group of packageGroups) {
			if (!isPlainObject(group)) continue;
			const subs = Array.isArray(group.subs) ? group.subs : [];
			for (const sub of subs) {
				if (isPlainObject(sub)) push(text(sub.option_text, 200));
			}
		}
	}
	return out.slice(0, 10);
}

/** Turn Steam's HTML comments into readable, line-broken text. */
function htmlToText(value: string | null): string | null {
	if (!value) return null;
	const plain = value
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/(p|li|div|h[1-6])>/gi, "\n")
		.replace(/<[^>]*>/g, " ")
		.replace(/&nbsp;/gi, " ")
		.replace(/&amp;/gi, "&")
		.replace(/&lt;/gi, "<")
		.replace(/&gt;/gi, ">")
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/gi, "'")
		.replace(/&reg;/gi, "®")
		.replace(/[ \t]+/g, " ")
		.replace(/\n[ \t]+/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	return plain || null;
}

function namedList(value: unknown): string[] {
	const list = Array.isArray(value) ? value : [];
	const out: string[] = [];
	for (const entry of list) {
		if (!isPlainObject(entry)) continue;
		const label = text(entry.description, 80);
		if (label && !out.includes(label)) out.push(label);
		if (out.length >= 20) break;
	}
	return out;
}

function stringList(value: unknown, max: number, maxLength: number): string[] {
	const list = Array.isArray(value) ? value : [];
	const out: string[] = [];
	// Steam occasionally returns a comma-joined label ("2K, Aspyr (Mac)") in a
	// one-element array. Each part is a separate developer/publisher row.
	for (const entry of list) {
		if (typeof entry !== "string") continue;
		for (const part of entry.split(",")) {
			const label = sanitizeGamingTitle(part).slice(0, maxLength);
			if (label && !out.includes(label)) out.push(label);
			if (out.length >= max) break;
		}
		if (out.length >= max) break;
	}
	return out;
}

function listOfObjects(value: unknown): Array<Record<string, unknown>> {
	return Array.isArray(value)
		? value.filter((entry): entry is Record<string, unknown> =>
				isPlainObject(entry),
			)
		: [];
}

function text(value: unknown, max: number): string | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	return trimmed.length > max ? trimmed.slice(0, max).trimEnd() : trimmed;
}

function finiteNumber(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function safeWebUrl(value: unknown): string | null {
	const raw = text(value, 500);
	if (!raw) return null;
	try {
		const parsed = new URL(raw);
		return parsed.protocol === "https:" || parsed.protocol === "http:"
			? parsed.toString()
			: null;
	} catch {
		return null;
	}
}

function safeSteamImage(value: unknown): string | null {
	const raw = text(value, 2048);
	return raw && isAllowedImage(raw) ? raw : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
