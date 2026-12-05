import { VORYNTH_VERSION, type GamingSearchResult } from "@vorynth/types";
import type {
	GamingDiscovery,
	GamingDiscoveryGame,
} from "./gaming.discovery.js";

/**
 * Wikidata discovery (v1.8.4) — the default title → Steam AppID path.
 *
 * Why Wikidata: it is public, documented, keyless, and carries the canonical
 * Steam application id as property **P1733** (a string). The documented flow is
 * two calls:
 *
 *   1. `wbsearchentities` (MediaWiki/Wikidata API) — title → candidate QIDs.
 *   2. `wbgetentities` — batch claims/labels/descriptions for those QIDs.
 *
 * A third batch fetches the labels of publisher/developer QIDs when present.
 * Every result must have P1733 and be an instance of **video game (Q7889)**;
 * DLC (Q1066707), films, series, bundles and unrelated items are dropped. A
 * same-named DLC therefore never becomes a silent match — the user either picks
 * an explicit result or enters the AppID/link themselves.
 *
 * Wikimedia etiquette: a descriptive User-Agent is mandatory, requests are
 * serialized with spacing, capped per day, and backed off after 429/5xx. Data
 * is CC0; results are cited as "Wikidata (CC0)" in the UI.
 *
 * No API key, no Developer Mode, no HTML scraping, no Steam store endpoint.
 */

export const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
/** Wikidata item for "video game". */
export const VIDEO_GAME_QID = "Q7889";
/** Wikidata item for "downloadable content" — never a followable game. */
export const DLC_QID = "Q1066707";
/** Steam application id property (string). */
export const STEAM_APP_ID_PROPERTY = "P1733";

const USER_AGENT = `Vorynth/${VORYNTH_VERSION} (+https://github.com/omidnw/vorynth; local-first desktop app)`;
const TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;
const ENTITY_CACHE_MAX_ENTRIES = 200;
const SEARCH_LIMIT = 10;
const RESULT_LIMIT = 10;
const MIN_SPACING_MS = 1_000;
const DAILY_REQUEST_CAP = 2_000;
const BACKOFF_BASE_MS = 60_000;
const BACKOFF_MAX_MS = 60 * 60 * 1000;
const QID_RE = /^Q\d{1,12}$/;

interface WikidataSearchResponse {
	search?: Array<{
		id?: string;
		label?: string;
		description?: string;
	}>;
}

interface WikidataSnak {
	mainsnak?: { datavalue?: { value?: unknown } };
}

interface WikidataEntity {
	id?: string;
	labels?: Record<string, { value?: string }>;
	descriptions?: Record<string, { value?: string }>;
	claims?: Record<string, WikidataSnak[]>;
}

interface WikidataEntitiesResponse {
	entities?: Record<string, WikidataEntity>;
}

interface WikidataQueryResponse {
	query?: { search?: Array<{ title?: string }> };
}

const APP_ID_RE = /^\d{1,10}$/;

export interface WikidataDiscoveryOptions {
	/** Test hook. */
	fetchImpl?: typeof fetch;
	now?: () => number;
	minSpacingMs?: number;
	cacheTtlMs?: number;
}

/** Normalize a user query for matching/caching (case, width, punctuation). */
export function normalizeGamingQuery(input: string): string {
	return input
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Exact title matches first, then prefix, then contains, then partial tokens.
 * Ranking is only presentation — every result is still an explicit choice.
 */
export function gamingTitleRank(label: string, query: string): number {
	const l = normalizeGamingQuery(label);
	const q = normalizeGamingQuery(query);
	if (!l || !q) return 4;
	if (l === q) return 0;
	if (l.startsWith(q)) return 1;
	if (l.includes(q)) return 2;
	const tokens = q.split(" ").filter(Boolean);
	if (tokens.length > 1 && tokens.every((t) => l.includes(t))) return 3;
	return 4;
}

export class WikidataDiscovery implements GamingDiscovery {
	readonly id = "wikidata" as const;
	readonly label = "Wikidata";
	readonly attribution =
		"Game discovery: Wikidata (CC0, wikidata.org). Steam AppIDs come from the Wikidata property P1733.";

	private readonly fetchImpl: typeof fetch;
	private readonly now: () => number;
	private readonly minSpacingMs: number;
	private readonly cacheTtlMs: number;

	private readonly cache = new Map<
		string,
		{ expiresAt: number; results: GamingSearchResult[] }
	>();
	private readonly entityCache = new Map<
		string,
		{ expiresAt: number; game: GamingDiscoveryGame }
	>();
	private readonly appIdCache = new Map<
		string,
		{ expiresAt: number; game: GamingDiscoveryGame }
	>();
	private readonly inFlight = new Map<string, Promise<GamingSearchResult[]>>();
	private readonly appIdInFlight = new Map<
		string,
		Promise<GamingDiscoveryGame | null>
	>();

	private nextRequestAt = 0;
	private backoffUntil = 0;
	private backoffMs = 0;
	private requestDay = "";
	private requestsToday = 0;

	constructor(options: WikidataDiscoveryOptions = {}) {
		this.fetchImpl = options.fetchImpl ?? fetch;
		this.now = options.now ?? Date.now;
		this.minSpacingMs = options.minSpacingMs ?? MIN_SPACING_MS;
		this.cacheTtlMs = options.cacheTtlMs ?? CACHE_TTL_MS;
	}

	async searchByTitle(query: string): Promise<GamingSearchResult[]> {
		const key = normalizeGamingQuery(query);
		if (key.length < 2) return [];

		const cached = this.cache.get(key);
		if (cached && cached.expiresAt > this.now()) return cached.results;

		const pending = this.inFlight.get(key);
		if (pending) return pending;

		// Coalesce concurrent identical queries (typing/debounce + double click).
		const task = this.discover(query)
			.then((results) => {
				this.remember(key, results);
				return results;
			})
			.finally(() => this.inFlight.delete(key));
		this.inFlight.set(key, task);
		return task;
	}

	async getGame(entityId: string): Promise<GamingDiscoveryGame | null> {
		const qid = entityId.trim();
		if (!QID_RE.test(qid)) return null;
		const cached = this.entityCache.get(qid);
		if (cached && cached.expiresAt > this.now()) return cached.game;

		const entities = await this.fetchEntities([qid]);
		const entity = entities[qid];
		const publishers = await this.labelBatch(
			collectReferenceIds(entity ? { [qid]: entity } : {}, ["P123", "P178"]),
		);
		const game = await this.toGame(entity, publishers);
		if (!game) return null;
		this.rememberEntity(qid, game);
		return game;
	}

	/**
	 * Resolve a Steam AppID through Wikidata's CirrusSearch
	 * (`haswbstatement:P1733=<id>`). Multiple items can share an AppID across a
	 * game's history (e.g. 730 is both CS:GO and CS2); the newest publication
	 * date wins, so adding 730 resolves Counter-Strike 2 rather than its
	 * predecessor. Null when nothing eligible exists.
	 */
	async getGameByAppId(appId: string): Promise<GamingDiscoveryGame | null> {
		const id = appId.trim();
		if (!APP_ID_RE.test(id)) return null;
		const cached = this.appIdCache.get(id);
		if (cached && cached.expiresAt > this.now()) return cached.game;
		const pending = this.appIdInFlight.get(id);
		if (pending) return pending;

		const task = this.resolveByAppId(id)
			.then((game) => {
				if (game) {
					this.appIdCache.set(id, {
						expiresAt: this.now() + this.cacheTtlMs,
						game,
					});
					while (this.appIdCache.size > ENTITY_CACHE_MAX_ENTRIES) {
						const oldest = this.appIdCache.keys().next().value;
						if (oldest === undefined) break;
						this.appIdCache.delete(oldest);
					}
				}
				return game;
			})
			.finally(() => this.appIdInFlight.delete(id));
		this.appIdInFlight.set(id, task);
		return task;
	}

	private async resolveByAppId(
		appId: string,
	): Promise<GamingDiscoveryGame | null> {
		const result = await this.request<WikidataQueryResponse>({
			action: "query",
			list: "search",
			srsearch: `haswbstatement:P1733=${appId}`,
			srlimit: "10",
		});
		const ids = (result.query?.search ?? [])
			.map((hit) => hit.title?.trim() ?? "")
			.filter((id) => QID_RE.test(id))
			.filter((id, index, all) => all.indexOf(id) === index)
			.slice(0, 50);
		if (ids.length === 0) return null;

		const entities = await this.fetchEntities(ids);
		const candidates = ids
			.map((id) => ({ id, entity: entities[id] }))
			.filter(
				(candidate): candidate is { id: string; entity: WikidataEntity } =>
					Boolean(candidate.entity) && hasAppId(candidate.entity!, appId),
			)
			// A real game only — never DLC/tools with their own item.
			.filter((candidate) => {
				const base = this.toGameFromEntity(
					candidate.entity,
					candidate.id,
					new Map(),
				);
				return base !== null;
			});
		if (candidates.length === 0) return null;

		candidates.sort(
			(a, b) => latestPublication(b.entity) - latestPublication(a.entity),
		);
		const chosen = candidates[0]!;
		const publishers = await this.labelBatch(
			collectReferenceIds({ [chosen.id]: chosen.entity }, ["P123", "P178"]),
		);
		return this.toGame(chosen.entity, publishers);
	}

	// ── Discovery pipeline ───────────────────────────────────────────────────

	private async discover(query: string): Promise<GamingSearchResult[]> {
		const term = query.trim();
		const search = await this.request<WikidataSearchResponse>({
			action: "wbsearchentities",
			search: term,
			language: "en",
			uselang: "en",
			type: "item",
			limit: String(SEARCH_LIMIT),
		});
		const ids = (search.search ?? [])
			.map((hit) => hit.id?.trim() ?? "")
			.filter((id) => QID_RE.test(id))
			.filter((id, index, all) => all.indexOf(id) === index)
			.slice(0, 50);
		if (ids.length === 0) return [];

		const entities = await this.fetchEntities(ids);
		const publishers = await this.labelBatch(
			collectReferenceIds(entities, ["P123", "P178"]),
		);

		const candidates: Array<{
			rank: number;
			result: GamingSearchResult;
		}> = [];
		for (const id of ids) {
			const entity = entities[id];
			const game = this.toGameFromEntity(entity, id, publishers);
			if (!game) continue;
			const rank = gamingTitleRank(game.title, term);
			candidates.push({ rank, result: game });
		}

		candidates.sort(
			(a, b) =>
				a.rank - b.rank ||
				a.result.title.length - b.result.title.length ||
				a.result.title.localeCompare(b.result.title),
		);

		// One followable game per AppID — keep the best-ranked occurrence.
		const seen = new Set<string>();
		const out: GamingSearchResult[] = [];
		for (const candidate of candidates) {
			if (seen.has(candidate.result.appId)) continue;
			seen.add(candidate.result.appId);
			out.push(candidate.result);
			if (out.length >= RESULT_LIMIT) break;
		}
		return out;
	}

	private async toGame(
		entity: WikidataEntity | undefined,
		publishers: Map<string, string>,
	): Promise<GamingDiscoveryGame | null> {
		if (!entity?.id) return null;
		const base = this.toGameFromEntity(entity, entity.id, publishers);
		if (!base?.entityId) return null;
		return {
			entityId: base.entityId,
			appId: base.appId,
			title: base.title,
			description: base.description ?? null,
			publisher: base.publisher ?? null,
			developer: base.developer ?? null,
		};
	}

	/**
	 * Filter + map one entity. Eligible means: has a P1733 Steam AppID AND is an
	 * instance of video game (Q7889), and is not downloadable content. This is
	 * what prevents "ELDEN RING (film)" or a same-named DLC from being offered
	 * as the game.
	 */
	private toGameFromEntity(
		entity: WikidataEntity | undefined,
		fallbackId: string,
		publishers: Map<string, string>,
	): GamingSearchResult | null {
		if (!entity) return null;
		const entityId = entity.id ?? fallbackId;
		if (!QID_RE.test(entityId)) return null;

		const claimValues = (property: string): unknown[] =>
			(entity.claims?.[property] ?? []).map(
				(snak) => snak.mainsnak?.datavalue?.value,
			);
		const claimIds = (property: string): string[] =>
			claimValues(property)
				.map(snakId)
				.filter((value): value is string => value !== null);

		// P1733 is a string datatype; P31/P123/P178 are item references
		// (`{id:"Q…"}`) — `claimIds`/`snakId` handle both real and fixture shapes.
		const appIds = claimValues(STEAM_APP_ID_PROPERTY)
			.filter((value): value is string => typeof value === "string")
			.map((value) => value.trim())
			.filter((value) => /^\d{1,10}$/.test(value));
		if (appIds.length === 0) return null;

		const instanceOf = claimIds("P31");
		if (!instanceOf.includes(VIDEO_GAME_QID)) return null;
		if (instanceOf.includes(DLC_QID)) return null;

		const title = (entity.labels?.en?.value ?? "").trim();
		if (!title) return null;

		const publisherId = claimIds("P123")[0];
		const developerId = claimIds("P178")[0];
		const appId = appIds[0]!;
		return {
			provider: "steam",
			appId,
			title,
			imageUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_231x87.jpg`,
			entityId,
			description: entity.descriptions?.en?.value?.trim() || undefined,
			publisher: publisherId ? (publishers.get(publisherId) ?? null) : null,
			developer: developerId ? (publishers.get(developerId) ?? null) : null,
		};
	}

	private async fetchEntities(
		ids: string[],
	): Promise<Record<string, WikidataEntity>> {
		if (ids.length === 0) return {};
		const unique = ids
			.filter((id) => QID_RE.test(id))
			.filter((id, index, all) => all.indexOf(id) === index)
			.slice(0, 50);
		if (unique.length === 0) return {};
		const body = await this.request<WikidataEntitiesResponse>({
			action: "wbgetentities",
			ids: unique.join("|"),
			props: "claims|labels|descriptions",
			languages: "en",
		});
		return body.entities ?? {};
	}

	/** Resolve a batch of QIDs to English labels (best-effort). */
	private async labelBatch(ids: string[]): Promise<Map<string, string>> {
		const unique = ids
			.filter((id) => QID_RE.test(id))
			.filter((id, index, all) => all.indexOf(id) === index)
			.slice(0, 50);
		if (unique.length === 0) return new Map();
		try {
			const body = await this.request<WikidataEntitiesResponse>({
				action: "wbgetentities",
				ids: unique.join("|"),
				props: "labels",
				languages: "en",
			});
			const map = new Map<string, string>();
			for (const [id, entity] of Object.entries(body.entities ?? {})) {
				const label = entity.labels?.en?.value?.trim();
				if (label) map.set(id, label);
			}
			return map;
		} catch {
			// Labels are optional metadata — never fail discovery over them.
			return new Map();
		}
	}

	// ── Wikimedia HTTP etiquette ─────────────────────────────────────────────

	private async request<T>(params: Record<string, string>): Promise<T> {
		await this.beforeRequest();
		const url = new URL(WIKIDATA_API);
		for (const [key, value] of Object.entries(params)) {
			url.searchParams.set(key, value);
		}
		url.searchParams.set("format", "json");

		let res: Response;
		try {
			res = await this.fetchImpl(url.toString(), {
				headers: {
					// Mandatory per the Wikimedia User-Agent policy.
					"user-agent": USER_AGENT,
					accept: "application/json",
				},
				redirect: "follow",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
		} catch (err) {
			this.noteFailure();
			throw err;
		}
		if (res.status === 429 || res.status >= 500) {
			const retryAfter = Number(res.headers.get("retry-after") ?? "0");
			this.noteFailure(Number.isFinite(retryAfter) ? retryAfter * 1000 : 0);
			throw new Error(`Wikidata request failed (${res.status})`);
		}
		if (!res.ok) {
			throw new Error(`Wikidata request failed (${res.status})`);
		}
		this.backoffMs = 0;
		this.backoffUntil = 0;
		return (await res.json()) as T;
	}

	private async beforeRequest(): Promise<void> {
		const now = this.now();
		if (now < this.backoffUntil) {
			throw new Error("Wikidata requests are paused briefly after a failure");
		}
		const day = new Date(now).toISOString().slice(0, 10);
		if (this.requestDay !== day) {
			this.requestDay = day;
			this.requestsToday = 0;
		}
		if (this.requestsToday >= DAILY_REQUEST_CAP) {
			throw new Error("Wikidata daily request limit reached");
		}
		const wait = this.nextRequestAt - now;
		if (wait > 0) await sleep(wait);
		this.nextRequestAt = this.now() + this.minSpacingMs;
		this.requestsToday += 1;
	}

	private noteFailure(retryAfterMs = 0): void {
		this.backoffMs = Math.min(
			Math.max(this.backoffMs * 2, BACKOFF_BASE_MS, retryAfterMs),
			BACKOFF_MAX_MS,
		);
		this.backoffUntil = this.now() + this.backoffMs;
	}

	private remember(key: string, results: GamingSearchResult[]): void {
		this.cache.set(key, {
			expiresAt: this.now() + this.cacheTtlMs,
			results,
		});
		while (this.cache.size > CACHE_MAX_ENTRIES) {
			const oldest = this.cache.keys().next().value;
			if (oldest === undefined) break;
			this.cache.delete(oldest);
		}
	}

	private rememberEntity(entityId: string, game: GamingDiscoveryGame): void {
		this.entityCache.set(entityId, {
			expiresAt: this.now() + this.cacheTtlMs,
			game,
		});
		while (this.entityCache.size > ENTITY_CACHE_MAX_ENTRIES) {
			const oldest = this.entityCache.keys().next().value;
			if (oldest === undefined) break;
			this.entityCache.delete(oldest);
		}
	}
}

/** Extract a QID from a Wikidata datavalue (item reference or string). */
function snakId(value: unknown): string | null {
	if (typeof value === "string") return QID_RE.test(value) ? value : null;
	if (value && typeof value === "object" && "id" in value) {
		const id = (value as { id?: unknown }).id;
		return typeof id === "string" && QID_RE.test(id) ? id : null;
	}
	return null;
}

/** True when the entity's P1733 claims include this Steam AppID. */
function hasAppId(entity: WikidataEntity, appId: string): boolean {
	return (entity.claims?.[STEAM_APP_ID_PROPERTY] ?? []).some(
		(snak) => snak.mainsnak?.datavalue?.value === appId,
	);
}

/** Latest P577 publication date (ms) — used to prefer a game's successor. */
function latestPublication(entity: WikidataEntity): number {
	let latest = 0;
	for (const snak of entity.claims?.P577 ?? []) {
		const value = snak.mainsnak?.datavalue?.value;
		if (!value || typeof value !== "object" || !("time" in value)) continue;
		const raw = String((value as { time?: unknown }).time ?? "");
		const ms = Date.parse(raw.replace(/^\+/, ""));
		if (Number.isFinite(ms) && ms > latest) latest = ms;
	}
	return latest;
}

/** Unique P123/P178 target ids across entities. */
function collectReferenceIds(
	entities: Record<string, WikidataEntity>,
	properties: string[],
): string[] {
	const ids: string[] = [];
	for (const entity of Object.values(entities)) {
		for (const property of properties) {
			for (const snak of entity.claims?.[property] ?? []) {
				const id = snakId(snak.mainsnak?.datavalue?.value);
				if (id) ids.push(id);
			}
		}
	}
	return ids;
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}
