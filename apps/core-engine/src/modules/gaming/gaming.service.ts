import {
	BadRequestException,
	ConflictException,
	Inject,
	Injectable,
	Logger,
	NotFoundException,
	Optional,
	ServiceUnavailableException,
	type OnModuleInit,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { desc, eq, ne } from "drizzle-orm";
import type {
	FollowGamingGameInput,
	GamingCacheStats,
	GamingGame,
	GamingLimits,
	GamingMode,
	GamingNote,
	GamingNoteImage,
	GamingNotesResponse,
	GamingRefreshResult,
	GamingSavedImage,
	GamingSaveImageInput,
	GamingSearchResponse,
	GamingStatus,
	SteamLocalApp,
	SteamLocalImportResult,
	SteamLocalStatus,
} from "@vorynth/types";
import { DatabaseService } from "../../db/database.service.js";
import {
	resolveGamingArtworkDir,
	resolveGamingImagesDir,
} from "../../db/paths.js";
import {
	gamingArtwork,
	gamingGames,
	gamingNotes,
	gamingSavedImages,
	type GamingArtworkRow,
	type GamingGameRow,
	type GamingNoteRow,
	type GamingSavedImageRow,
} from "../../db/schema.js";
import { HistoryService } from "../history/history.service.js";
import { PluginsService } from "../plugins/plugins.service.js";
import { SchedulerService } from "../scheduler/scheduler.service.js";
import type { GamingProvider, GamingProviderNote } from "./gaming.provider.js";
import type {
	GamingDiscovery,
	GamingDiscoveryGame,
} from "./gaming.discovery.js";
import { WikidataDiscovery } from "./wikidata.discovery.js";
import {
	alignNoteImages,
	isSteamImageUrl,
	MAX_NOTE_IMAGES,
	remapNoteImages,
	sanitizeGamingText,
	sanitizeGamingTitle,
} from "./gaming.sanitize.js";
import {
	detectSteamPresence,
	scanSteamLibraries,
	type SteamLibraryApp,
	type SteamLibraryScan,
} from "./steam-local.js";
import { detectSteamAccount } from "./steam-account.js";
import {
	SteamGamingProvider,
	STEAM_ARTWORK_HOST_SUFFIX,
} from "./steam.provider.js";

/**
 * Gaming service (v1.8.4) — the bundled System Plugin's engine side.
 *
 * Owns followed games (AppID identity), the bounded local notes/artwork cache,
 * refresh scheduling, and the provider contract. The provider only talks to
 * its own API; this service decides what is stored, for how long, and whether
 * a request may go out at all.
 *
 * Boundaries:
 * - Provider requests are spaced (leaky bucket), capped per day, and back off
 *   exponentially after failures. Steam's Web API Terms allow 100k calls/day;
 *   this app stays far below that, and the cap is a safety net.
 * - Artwork is fetched only from Steam's own CDN (`*.steamstatic.com`), is
 *   size/type/magic-byte checked, and is written to `<data>/gaming/artwork`.
 *   It is never committed, bundled, or redistributed — it is a per-device
 *   cache the user can clear.
 * - Notes are stored as sanitized plain text keyed by the provider's own item
 *   id (Steam `gid`), so the same announcement can never appear twice.
 * - Disabling the plugin stops every network path (routes refuse, the
 *   scheduled job returns immediately) but keeps cached data until the user
 *   explicitly clears it.
 */

/** Plugin id in the built-in registry. */
export const GAMING_PLUGIN_ID = "gaming";

const PROVIDER_ID = "steam" as const;
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const MIN_REQUEST_SPACING_MS = 1_200;
const DAILY_REQUEST_CAP = 2_000;
const NOTES_PER_REFRESH = 20;
const REFRESH_PER_PASS = 5;
const MAX_ARTWORK_FILES = 200;
const MAX_ARTWORK_BYTES = 20 * 1024 * 1024;
const MAX_ARTWORK_FILE_BYTES = 2 * 1024 * 1024;
const BACKOFF_BASE_MS = 60_000;
const BACKOFF_MAX_MS = 60 * 60 * 1000;
/** Guard against a pathological provider response. */
const MAX_NOTES_PER_REFRESH = 50;
/** User-kept note images: bounded like artwork, but explicit ownership. */
const MAX_SAVED_IMAGES = 200;
const MAX_SAVED_IMAGE_BYTES = 60 * 1024 * 1024;
const MAX_SAVED_IMAGE_FILE_BYTES = 10 * 1024 * 1024;

/** The tiny slice of HistoryService this module needs (settings store). */
export interface GamingSettingsReader {
	getSetting<T>(key: string, fallback: T): T;
	setSetting(key: string, value: unknown): void;
}

/** The tiny slice of PluginsService this module needs (enable gate). */
export interface GamingPluginGate {
	isEnabled(id: string): Promise<boolean>;
}

/** The tiny slice of SchedulerService this module needs. */
export interface GamingScheduler {
	every(intervalMs: number, name: string, job: () => Promise<void>): () => void;
}

export interface GamingServiceOptions {
	/** Test hook — 0 disables spacing. */
	minSpacingMs?: number;
	refreshIntervalMs?: number;
	/** Test hook for artwork downloads. */
	fetchImpl?: typeof fetch;
	/** Test hook — skip the scheduler registration. */
	disableScheduler?: boolean;
	/** Discovery implementation; Wikidata ships. */
	discovery?: GamingDiscovery;
	/** Test hook: known Steam roots (defaults are platform paths). */
	steamRoots?: string[];
	/** Local library scan cache TTL (default 30s). */
	localScanTtlMs?: number;
}

@Injectable()
export class GamingService implements OnModuleInit {
	private readonly logger = new Logger("Gaming");
	private readonly provider: GamingProvider;
	private readonly minSpacingMs: number;
	private readonly refreshIntervalMs: number;
	private readonly fetchImpl: typeof fetch;
	private readonly disableScheduler: boolean;
	private readonly discovery: GamingDiscovery;
	private readonly steamRoots: string[] | undefined;
	private readonly localScanTtlMs: number;
	/** Last opt-in library scan (in-memory only; never persisted). */
	private lastScan: { at: number; scan: SteamLibraryScan } | null = null;

	private lastRequestAt = 0;
	private backoffUntil = 0;
	private backoffMs = 0;
	private requestDay = "";
	private requestsToday = 0;

	constructor(
		@Inject(DatabaseService) private readonly db: DatabaseService,
		@Inject(HistoryService) private readonly settings: GamingSettingsReader,
		@Inject(PluginsService) private readonly plugins: GamingPluginGate,
		@Inject(SchedulerService) private readonly scheduler: GamingScheduler,
		@Optional() provider?: GamingProvider,
		@Optional() options: GamingServiceOptions = {},
	) {
		this.provider = provider ?? new SteamGamingProvider();
		this.minSpacingMs = options.minSpacingMs ?? MIN_REQUEST_SPACING_MS;
		this.refreshIntervalMs = options.refreshIntervalMs ?? REFRESH_INTERVAL_MS;
		this.fetchImpl = options.fetchImpl ?? fetch;
		this.disableScheduler = options.disableScheduler === true;
		this.discovery = options.discovery ?? new WikidataDiscovery();
		this.steamRoots = options.steamRoots;
		this.localScanTtlMs = options.localScanTtlMs ?? 30_000;
	}

	onModuleInit(): void {
		// Sanitizer upgrades must repair already-cached notes immediately, not
		// only after a 30-minute refresh. This is local-only text rewriting and
		// runs even while the plugin is disabled (no deletion, no network).
		try {
			this.resanitizeCachedNotes();
		} catch (err) {
			this.logger.warn(`gaming cache text repair failed: ${errMessage(err)}`);
		}
		// Retention pruning is part of a running plugin, not an opt-out: a
		// disabled plugin keeps its cache until the user clears it.
		void this.pruneIfEnabled();
		if (this.disableScheduler) return;
		this.scheduler.every(this.refreshIntervalMs, "gaming-refresh", async () => {
			await this.refreshAll(false);
		});
	}

	/** Prune only while the plugin is enabled (a no-op opt-out keeps data). */
	private async pruneIfEnabled(): Promise<void> {
		try {
			if (await this.plugins.isEnabled(GAMING_PLUGIN_ID)) this.prune();
		} catch (err) {
			this.logger.warn(`gaming cache prune failed: ${errMessage(err)}`);
		}
	}

	// ── Status / settings ────────────────────────────────────────────────────

	async status(authorized = true): Promise<GamingStatus> {
		const enabled = await this.plugins.isEnabled(GAMING_PLUGIN_ID);
		const cache = authorized
			? this.cacheStats()
			: { games: 0, notes: 0, artworkFiles: 0, artworkBytes: 0 };
		const autoRefresh = this.setting("gaming.autoRefresh", true);
		const last = authorized ? this.lastRefreshAt() : null;
		const mode = authorized ? this.mode() : "public";
		const steam = authorized
			? this.steamSummary(mode)
			: {
					detected: false,
					optedIn: false,
					libraries: 0,
					apps: 0,
					scannedAt: null,
					account: null,
				};
		return {
			enabled,
			provider: PROVIDER_ID,
			attribution: this.provider.attribution,
			searchMode: !enabled
				? "manual"
				: mode === "local"
					? "local"
					: this.setting("gaming.titleSearch", true)
						? "wikidata"
						: "manual",
			mode,
			steam,
			discovery: {
				id: this.discovery.id,
				label: this.discovery.label,
				attribution: this.discovery.attribution,
			},
			cache,
			limits: this.limits(),
			lastRefreshAt: last,
			nextRefreshAt:
				authorized && enabled && autoRefresh && last !== null
					? last + this.refreshIntervalMs
					: null,
		};
	}

	limits(): GamingLimits {
		return {
			refreshMinutes: Math.round(this.refreshIntervalMs / 60_000),
			retentionDays: clampInt(
				this.setting("gaming.retentionDays", 90),
				1,
				3_650,
			),
			maxNotesPerGame: clampInt(
				this.setting("gaming.maxNotesPerGame", 40),
				1,
				200,
			),
			maxArtworkFiles: MAX_ARTWORK_FILES,
			maxArtworkBytes: MAX_ARTWORK_BYTES,
		};
	}

	// ── Optional local Steam mode (v1.8.4) ───────────────────────────────────

	/** Active mode. Local is explicit and never auto-falls back to public. */
	private mode(): GamingMode {
		// Both settings must agree: a stale "local" without opt-in is treated as
		// public, never as a half-enabled local mode.
		return this.setting<GamingMode>("gaming.mode", "public") === "local" &&
			this.localOptIn()
			? "local"
			: "public";
	}

	private localOptIn(): boolean {
		return this.setting<boolean>("gaming.localOptIn", false) === true;
	}

	/** Presence-only summary before opt-in; scan summary only after opt-in. */
	private steamSummary(mode: GamingMode): Omit<SteamLocalStatus, "mode"> {
		const presence = detectSteamPresence({ roots: this.steamRoots });
		const optedIn = mode === "local" && this.localOptIn();
		return {
			detected: presence.detected,
			optedIn,
			libraries: optedIn ? (this.lastScan?.scan.libraries.length ?? 0) : 0,
			apps: optedIn ? (this.lastScan?.scan.apps.length ?? 0) : 0,
			scannedAt: optedIn ? (this.lastScan?.at ?? null) : null,
			// Only the opted-in local mode needs an account identity, and only the
			// trusted desktop ever receives this response.
			account:
				optedIn && presence.detected ? detectSteamAccount(presence.root) : null,
		};
	}

	async steamStatus(): Promise<SteamLocalStatus> {
		const mode = this.mode();
		return { ...this.steamSummary(mode), mode };
	}

	/**
	 * Explicit opt-in. Requires Steam to be installed; the answer is presence
	 * only. Library metadata is read for the first time here.
	 */
	async enableSteamMode(): Promise<SteamLocalStatus> {
		await this.assertEnabled();
		const presence = detectSteamPresence({ roots: this.steamRoots });
		if (!presence.detected) {
			throw new ConflictException({
				code: "STEAM_NOT_FOUND",
				message:
					"Steam was not detected on this device. Install it from Steam's website, then try again.",
			});
		}
		this.settings.setSetting("gaming.mode", "local");
		this.settings.setSetting("gaming.localOptIn", true);
		this.scanLocal(true);
		return this.steamStatus();
	}

	/**
	 * Explicit disconnect / manual return to Public. Followed games, their
	 * notes, and any cached artwork are preserved untouched.
	 */
	async disableSteamMode(): Promise<SteamLocalStatus> {
		await this.assertEnabled();
		this.settings.setSetting("gaming.mode", "public");
		this.settings.setSetting("gaming.localOptIn", false);
		this.lastScan = null;
		return this.steamStatus();
	}

	/** Reviewable installed-app list. Reads only libraryfolders + manifests. */
	async localLibrary(force = false): Promise<SteamLocalApp[]> {
		await this.assertEnabled();
		await this.requireLocalMode();
		const scan = this.scanLocal(force);
		const imported = new Set(
			(
				this.db.rawDb
					.prepare("SELECT app_id FROM gaming_games")
					.all() as Array<{ app_id: string }>
			).map((row) => row.app_id),
		);
		return scan.apps.map((app) => ({
			...app,
			imported: imported.has(app.appId),
		}));
	}

	/** Case-insensitive/fuzzy title search limited to the local library. */
	async searchLocal(query: string): Promise<SteamLocalApp[]> {
		const apps = await this.localLibrary();
		const term = query.trim();
		if (!term) return apps;
		return apps
			.map((app) => ({ app, score: localTitleScore(app.name, term) }))
			.filter((hit) => hit.score >= 0)
			.sort(
				(a, b) =>
					a.score - b.score ||
					a.app.name.localeCompare(b.app.name, "en", {
						sensitivity: "base",
					}),
			)
			.map((hit) => hit.app);
	}

	/**
	 * Import selected installed games. This path deliberately performs NO
	 * discovery, metadata, artwork, or notes requests — the ACF title is the
	 * only metadata used.
	 */
	async importLocal(appIds: string[]): Promise<SteamLocalImportResult> {
		await this.assertEnabled();
		await this.requireLocalMode();
		const scan = this.scanLocal();
		const byId = new Map(scan.apps.map((app) => [app.appId, app]));
		const result: SteamLocalImportResult = {
			imported: 0,
			skipped: 0,
			invalid: [],
		};
		const seen = new Set<string>();
		for (const raw of appIds) {
			const appId = raw.trim();
			if (!this.provider.validateAppId(appId) || seen.has(appId)) {
				if (appId && !seen.has(appId)) result.invalid.push(appId);
				continue;
			}
			seen.add(appId);
			const app = byId.get(appId);
			if (!app) {
				result.invalid.push(appId);
				continue;
			}
			const created = await this.insertLocalGame(app);
			if (created) result.imported += 1;
			else result.skipped += 1;
		}
		return result;
	}

	/** Insert one local library app without any network lookup. */
	private async insertLocalGame(app: SteamLibraryApp): Promise<boolean> {
		const existing = await this.gameRow(app.appId);
		if (existing) {
			// Preserve notes/artwork; only upgrade a neutral placeholder label.
			if (/^Steam app \d+$/.test(existing.title)) {
				await this.db.db
					.update(gamingGames)
					.set({ title: app.name })
					.where(eq(gamingGames.id, existing.id))
					.run();
			}
			return false;
		}
		await this.db.db
			.insert(gamingGames)
			.values({
				id: this.gameId(app.appId),
				provider: PROVIDER_ID,
				appId: app.appId,
				title: app.name,
				publisher: null,
				developer: null,
				storeUrl: this.provider.storeUrlFor(app.appId),
				artworkUrl: null,
				releaseDate: null,
				source: "local",
				followedAt: new Date(),
				lastRefreshedAt: null,
				lastError: null,
			})
			.onConflictDoNothing()
			.run();
		return true;
	}

	/** Follow an explicit Steam Store result; allowed in local and public modes. */
	private async followStore(input: FollowGamingGameInput): Promise<GamingGame> {
		const appIdInput = this.resolveAppIdInput(input);
		if (!appIdInput) {
			throw new ConflictException({
				code: "GAMING_APP_ID_REQUIRED",
				message: "Choose a Steam Store result or enter its AppID.",
			});
		}
		const appId = this.normalizeAppId(appIdInput);
		const existing = await this.gameRow(appId);
		if (existing) {
			const title = sanitizeGamingTitle(input.title);
			if (title && /^Steam app \d+$/.test(existing.title)) {
				await this.db.db
					.update(gamingGames)
					.set({ title })
					.where(eq(gamingGames.id, existing.id))
					.run();
				const updated = await this.gameRow(appId);
				if (updated) return this.toGameDto(updated);
			}
			return this.toGameDto(existing);
		}

		const title = sanitizeGamingTitle(input.title) || `Steam app ${appId}`;
		const candidates = [
			...(input.imageUrl && /^https:\/\//i.test(input.imageUrl)
				? [input.imageUrl]
				: []),
			...this.provider.artworkUrlsFor(appId),
		];
		await this.db.db
			.insert(gamingGames)
			.values({
				id: this.gameId(appId),
				provider: PROVIDER_ID,
				appId,
				title,
				publisher: null,
				developer: null,
				storeUrl: this.provider.storeUrlFor(appId),
				artworkUrl: candidates[0] ?? null,
				releaseDate: null,
				followedAt: new Date(),
				lastRefreshedAt: null,
				lastError: null,
			})
			.onConflictDoNothing()
			.run();

		try {
			await this.cacheArtwork(appId, candidates);
		} catch (err) {
			this.logger.warn(`gaming artwork failed (${appId}): ${errMessage(err)}`);
		}
		try {
			await this.syncNotes(appId);
			await this.db.db
				.update(gamingGames)
				.set({ lastRefreshedAt: new Date(), lastError: null })
				.where(eq(gamingGames.id, this.gameId(appId)))
				.run();
		} catch (err) {
			this.logger.warn(`gaming notes failed (${appId}): ${errMessage(err)}`);
			await this.recordError(appId, errMessage(err));
		}
		const row = await this.gameRow(appId);
		if (!row) throw new Error("gaming: store follow row vanished");
		return this.toGameDto(row);
	}

	/** Follow in local mode — AppID must exist in the scanned library. */
	private async followLocal(input: FollowGamingGameInput): Promise<GamingGame> {
		if (input.entityId) {
			throw new ConflictException({
				code: "GAMING_LOCAL_ONLY",
				message:
					"Local mode imports installed games only. Switch to Public mode to add other titles.",
			});
		}
		const appId = this.resolveAppIdInput(input);
		if (!appId) {
			throw new ConflictException({
				code: "GAMING_APP_ID_REQUIRED",
				message: "Pick a game from your Steam library.",
			});
		}
		await this.requireLocalMode();
		const scan = this.scanLocal();
		const app = scan.apps.find((entry) => entry.appId === appId);
		if (!app) {
			throw new ConflictException({
				code: "GAMING_NOT_IN_LOCAL_LIBRARY",
				message:
					"That AppID is not in your local Steam library. Switching to Public mode allows other games.",
			});
		}
		const existing = await this.gameRow(appId);
		if (existing) {
			if (/^Steam app \d+$/.test(existing.title)) {
				await this.db.db
					.update(gamingGames)
					.set({ title: app.name })
					.where(eq(gamingGames.id, existing.id))
					.run();
				const updated = await this.gameRow(appId);
				if (updated) return this.toGameDto(updated, undefined, true);
			}
			return this.toGameDto(existing, undefined, true);
		}
		await this.insertLocalGame(app);
		const row = await this.gameRow(appId);
		if (!row) throw new Error("gaming: local follow row vanished");
		return this.toGameDto(row, undefined, true);
	}

	private async requireLocalMode(): Promise<void> {
		if (this.mode() !== "local" || !this.localOptIn()) {
			throw new ConflictException({
				code: "STEAM_LOCAL_OFF",
				message: "Local Steam mode is not enabled.",
			});
		}
	}

	/** Scan with a short TTL so library reads stay bounded. */
	private scanLocal(force = false): SteamLibraryScan {
		const now = Date.now();
		if (
			!force &&
			this.lastScan &&
			now - this.lastScan.at < this.localScanTtlMs
		) {
			return this.lastScan.scan;
		}
		const presence = detectSteamPresence({ roots: this.steamRoots });
		const scan =
			presence.detected && presence.root
				? scanSteamLibraries(presence.root)
				: { libraries: [], apps: [], duplicates: 0, skipped: 0 };
		this.lastScan = { at: now, scan };
		return scan;
	}

	// ── Followed games ───────────────────────────────────────────────────────

	async listGames(authorized = true): Promise<GamingGame[]> {
		await this.assertEnabled();
		const rows = await (
			authorized
				? this.db.db.select().from(gamingGames)
				: this.db.db
						.select()
						.from(gamingGames)
						.where(ne(gamingGames.source, "local"))
		).orderBy(desc(gamingGames.followedAt));
		const counts = this.noteCounts();
		// Local mode can truthfully mark installed games; public mode leaves it
		// unknown (never imply ownership or installation from a follow).
		const installed =
			authorized && this.mode() === "local"
				? new Set(this.scanLocal().apps.map((app) => app.appId))
				: null;
		return rows.map((row) =>
			this.toGameDto(row, counts, installed ? installed.has(row.appId) : null),
		);
	}

	/**
	 * Follow a game. Accepts a Wikidata `entityId` (from a discovery result), a
	 * Steam AppID, or a Steam store URL. Following is idempotent.
	 *
	 * A discovery result is re-verified here — its P1733 must equal the AppID —
	 * so the UI can never force a wrong identity. Without a discovery item (the
	 * explicit fallback) the game is followed with a neutral "Steam app <id>"
	 * title; metadata is never invented.
	 */
	async follow(
		input: FollowGamingGameInput,
		authorized = true,
	): Promise<GamingGame> {
		await this.assertEnabled();
		if (input.source === "store") {
			return this.followStore(input);
		}
		if (authorized && this.mode() === "local") return this.followLocal(input);
		const appIdInput = this.resolveAppIdInput(input);
		const entityId = input.entityId?.trim() || null;
		let meta: GamingDiscoveryGame | null = null;
		if (entityId) {
			try {
				meta = await this.discovery.getGame(entityId);
			} catch (err) {
				this.logger.warn(
					`gaming discovery lookup failed (${entityId}): ${errMessage(err)}`,
				);
			}
			if (meta && appIdInput && meta.appId !== appIdInput) {
				throw new ConflictException({
					code: "GAMING_ENTITY_MISMATCH",
					message: "That discovery result points to a different Steam AppID.",
				});
			}
		}
		// Adding by AppID should still show the game's name/publisher: resolve
		// it through Wikidata (newest item for the AppID wins). Best-effort —
		// an outage keeps the neutral "Steam app <id>" label.
		if (!meta && appIdInput && this.setting("gaming.titleSearch", true)) {
			try {
				meta = await this.discovery.getGameByAppId(appIdInput);
			} catch (err) {
				this.logger.warn(
					`gaming discovery lookup failed (app ${appIdInput}): ${errMessage(err)}`,
				);
			}
		}
		const resolvedAppId = appIdInput ?? meta?.appId;
		if (!resolvedAppId) {
			if (entityId && !meta) {
				throw new ServiceUnavailableException({
					code: "GAMING_DISCOVERY_UNAVAILABLE",
					message:
						"Wikidata could not verify that game. Add it by Steam AppID instead.",
				});
			}
			throw new ConflictException({
				code: "GAMING_APP_ID_REQUIRED",
				message:
					"Enter a Steam AppID, paste a Steam store link, or pick a search result.",
			});
		}
		const appId = this.normalizeAppId(resolvedAppId);
		const existing = await this.gameRow(appId);
		if (existing) {
			// Never reveal or mutate a private local import to an unauthenticated
			// caller, even if they guess the AppID.
			if (!authorized && existing.source === "local") {
				throw new NotFoundException(`game ${appId} is not followed`);
			}
			// A manual AppID follow can be enriched later by picking the game's
			// discovery result — keep the identity, upgrade the metadata.
			if (meta) {
				await this.db.db
					.update(gamingGames)
					.set({
						title: meta.title,
						publisher: meta.publisher,
						developer: meta.developer,
						storeUrl: this.provider.storeUrlFor(appId),
					})
					.where(eq(gamingGames.id, existing.id))
					.run();
				const updated = await this.gameRow(appId);
				return this.toGameDto(updated ?? existing);
			}
			return this.toGameDto(existing);
		}

		const artworkUrls = this.provider.artworkUrlsFor(appId);
		await this.db.db
			.insert(gamingGames)
			.values({
				id: this.gameId(appId),
				provider: PROVIDER_ID,
				appId,
				title: meta?.title ?? `Steam app ${appId}`,
				publisher: meta?.publisher ?? null,
				developer: meta?.developer ?? null,
				storeUrl: this.provider.storeUrlFor(appId),
				artworkUrl: artworkUrls[0] ?? null,
				releaseDate: null,
				followedAt: new Date(),
				lastRefreshedAt: null,
				lastError: null,
			})
			.onConflictDoNothing()
			.run();

		try {
			await this.cacheArtwork(appId, artworkUrls);
		} catch (err) {
			this.logger.warn(`gaming artwork failed (${appId}): ${errMessage(err)}`);
		}
		try {
			await this.syncNotes(appId);
			await this.db.db
				.update(gamingGames)
				.set({ lastRefreshedAt: new Date(), lastError: null })
				.where(eq(gamingGames.id, this.gameId(appId)))
				.run();
		} catch (err) {
			this.logger.warn(`gaming notes failed (${appId}): ${errMessage(err)}`);
			await this.recordError(appId, errMessage(err));
		}
		const row = await this.gameRow(appId);
		if (!row) throw new Error("gaming: follow row vanished");
		return this.toGameDto(row);
	}

	/** Stop following a game and delete its cached notes/artwork. */
	async unfollow(
		appIdParam: string,
		authorized = true,
	): Promise<{ removed: boolean }> {
		await this.assertEnabled();
		const appId = this.normalizeAppId(appIdParam);
		const row = await this.gameRow(appId);
		if (!row) return { removed: false };
		if (!authorized && row.source === "local") {
			throw new NotFoundException(`game ${appId} is not followed`);
		}
		await this.db.db
			.delete(gamingNotes)
			.where(eq(gamingNotes.appId, appId))
			.run();
		const art = await this.artworkRow(appId);
		if (art) {
			await rm(join(resolveGamingArtworkDir(), art.fileName), {
				force: true,
			}).catch(() => undefined);
			await this.db.db
				.delete(gamingArtwork)
				.where(eq(gamingArtwork.appId, appId))
				.run();
		}
		await this.db.db
			.delete(gamingGames)
			.where(eq(gamingGames.id, row.id))
			.run();
		return { removed: true };
	}

	// ── Notes ────────────────────────────────────────────────────────────────

	/**
	 * Cached notes for a game. `refresh` attempts a live refresh first but never
	 * blocks the cached result: offline, rate-limited, or failing requests still
	 * return what is stored, flagged `stale`.
	 */
	async notes(
		appIdParam: string,
		options: { refresh?: boolean; force?: boolean } = {},
		authorized = true,
	): Promise<GamingNotesResponse> {
		await this.assertEnabled();
		const appId = this.normalizeAppId(appIdParam);
		const before = await this.gameRow(appId);
		if (!before) throw new NotFoundException(`game ${appId} is not followed`);
		if (!authorized && before.source === "local") {
			throw new NotFoundException(`game ${appId} is not followed`);
		}

		if (options.refresh) {
			await this.refreshGame(
				appId,
				{ force: options.force === true },
				authorized,
			);
		}
		const row = (await this.gameRow(appId)) ?? before;
		const rows = await this.db.db
			.select()
			.from(gamingNotes)
			.where(eq(gamingNotes.appId, appId))
			.orderBy(desc(gamingNotes.publishedAt));
		const lastRefreshedAt = row.lastRefreshedAt?.getTime() ?? null;
		return {
			appId,
			title: row.title,
			notes: rows.map((n) => this.toNoteDto(n)),
			lastRefreshedAt,
			stale:
				row.lastError !== null ||
				lastRefreshedAt === null ||
				Date.now() - lastRefreshedAt > this.refreshIntervalMs,
			error: row.lastError,
		};
	}

	// ── Search ───────────────────────────────────────────────────────────────

	/**
	 * Title search. Discovery maps a title to a Steam AppID through Wikidata
	 * (documented, keyless, CC0). When discovery is disabled (or the query is
	 * too short) the response says `manual`, and the UI offers AppID entry
	 * instead of pretending there are no games. An unreachable source is
	 * reported as `unavailable` so the UI can say so.
	 */
	async search(
		query: string,
		authorized = true,
	): Promise<GamingSearchResponse> {
		await this.assertEnabled();
		// Local mode never calls public discovery for the desktop. An
		// unauthenticated caller gets the public path only — no local state.
		if (authorized && this.mode() === "local") {
			return { mode: "local", results: [] };
		}
		const mode = this.setting("gaming.titleSearch", true)
			? ("wikidata" as const)
			: ("manual" as const);
		const term = query.trim();
		if (mode === "manual" || term.length < 2) {
			return { mode, results: [] };
		}
		try {
			const results = await this.discovery.searchByTitle(term);
			return { mode, results: results.slice(0, 10) };
		} catch (err) {
			this.logger.warn(`gaming discovery failed: ${errMessage(err)}`);
			return { mode, results: [], unavailable: true };
		}
	}

	// ── Refresh ──────────────────────────────────────────────────────────────

	/** Manual refresh of every followed game (Settings/Page "Refresh"). */
	async refreshAll(
		force: boolean,
		authorized = true,
	): Promise<GamingRefreshResult> {
		if (!(await this.plugins.isEnabled(GAMING_PLUGIN_ID))) {
			return { refreshed: 0, failed: 0, skipped: true, errors: [] };
		}
		// Local mode never performs background network work; note fetching is
		// only an explicit click (force=true).
		if (authorized && this.mode() === "local" && !force) {
			return { refreshed: 0, failed: 0, skipped: true, errors: [] };
		}
		if (!force && !this.setting("gaming.autoRefresh", true)) {
			return { refreshed: 0, failed: 0, skipped: true, errors: [] };
		}
		const query = this.db.db.select().from(gamingGames);
		const rows = await (
			authorized ? query : query.where(ne(gamingGames.source, "local"))
		).orderBy(gamingGames.lastRefreshedAt);
		let refreshed = 0;
		let failed = 0;
		let attempted = 0;
		const errors: string[] = [];
		for (const row of rows) {
			if (!this.isDue(row) && !force) continue;
			if (!force && attempted >= REFRESH_PER_PASS) break;
			attempted += 1;
			const ok = await this.refreshGame(row.appId, { force }, authorized);
			if (ok) refreshed += 1;
			else {
				failed += 1;
				errors.push(`${row.title}: refresh failed`);
			}
		}
		return { refreshed, failed, skipped: false, errors };
	}

	/**
	 * Refresh one game. Returns true on success; every failure is recorded on
	 * the row (`lastError`) so the UI can explain it and cached notes remain
	 * readable. Never throws (except for an unknown game).
	 */
	async refreshGame(
		appIdParam: string,
		options: { force?: boolean } = {},
		authorized = true,
	): Promise<boolean> {
		await this.assertEnabled();
		const appId = this.normalizeAppId(appIdParam);
		const row = await this.requireGameRow(appId);
		if (!authorized && row.source === "local") {
			throw new NotFoundException(`game ${appId} is not followed`);
		}
		if (!options.force && !this.isDue(row)) return true;
		try {
			// Repair a neutral AppID label left by an earlier add/failed lookup.
			const repair = await this.resolveMissingTitle(row);
			if (repair) {
				await this.db.db
					.update(gamingGames)
					.set(repair)
					.where(eq(gamingGames.id, row.id))
					.run();
			}
			// Artwork is derived from the AppID (no metadata endpoint); notes are
			// the documented Steam news call.
			await this.cacheArtwork(appId, this.provider.artworkUrlsFor(appId));
			await this.syncNotes(appId);
			await this.db.db
				.update(gamingGames)
				.set({ lastRefreshedAt: new Date(), lastError: null })
				.where(eq(gamingGames.id, row.id))
				.run();
			return true;
		} catch (err) {
			const message = errMessage(err);
			this.logger.warn(`gaming refresh failed (${appId}): ${message}`);
			await this.recordError(appId, message);
			return false;
		}
	}

	/**
	 * Explicit user-requested artwork fetch for one followed game. Import and
	 * mount never call this: it is the opt-in network action for a game whose
	 * artwork is not already cached. Only the provider's bounded Steam-CDN URLs
	 * are used — the caller supplies no URL, so arbitrary hosts stay impossible.
	 */
	async refreshArtwork(appIdParam: string): Promise<GamingGame> {
		await this.assertEnabled();
		const appId = this.normalizeAppId(appIdParam);
		const row = await this.requireGameRow(appId);
		const urls = this.provider.artworkUrlsFor(appId);
		if (urls.length === 0) {
			throw new ConflictException({
				code: "GAMING_ARTWORK_UNAVAILABLE",
				message: "No Steam artwork source is available for this AppID.",
			});
		}
		await this.cacheArtwork(appId, urls);
		const updated = await this.gameRow(appId);
		const dto = this.toGameDto(updated ?? row);
		// A local game has no direct image URL, so an uncached result means the
		// bounded Steam fetch did not produce a safe image. Report that instead
		// of pretending the action worked.
		if (!dto.artworkCached && !dto.artworkUrl) {
			throw new ServiceUnavailableException({
				code: "GAMING_ARTWORK_UNAVAILABLE",
				message: "Steam artwork could not be fetched right now.",
			});
		}
		return dto;
	}

	/**
	 * Fetch and upsert notes for a game. Failure (null) throws so the caller
	 * distinguishes "Steam is unreachable" from "no notes published".
	 */
	private async syncNotes(appId: string): Promise<void> {
		const notes = await this.runRequest(async () => {
			const result = await this.provider.getNotes(appId, NOTES_PER_REFRESH);
			// Treat an unreachable provider as a failed request so the backoff
			// state advances; "no notes" is a successful empty array.
			if (result === null) throw new Error("Steam news is unreachable");
			return result;
		});
		for (const note of notes.slice(0, MAX_NOTES_PER_REFRESH)) {
			await this.upsertNote(appId, note);
		}
		await this.pruneNotes();
	}

	private async upsertNote(
		appId: string,
		note: GamingProviderNote,
	): Promise<void> {
		const id = `${PROVIDER_ID}:${note.providerItemId}`;
		const publishedAt = new Date(note.publishedAt);
		const values = {
			id,
			provider: PROVIDER_ID,
			appId,
			providerItemId: note.providerItemId,
			title: note.title,
			url: note.url,
			author: note.author,
			feedName: note.feedName,
			feedType: note.feedType,
			tags: note.tags,
			kind: note.kind,
			publishedAt,
			contentText: note.contentText,
			images: note.images ?? [],
			sourceLabel: note.sourceLabel,
			fetchedAt: new Date(),
		};
		await this.db.db
			.insert(gamingNotes)
			.values(values)
			.onConflictDoUpdate({
				target: gamingNotes.id,
				set: {
					title: values.title,
					url: values.url,
					author: values.author,
					feedName: values.feedName,
					feedType: values.feedType,
					tags: values.tags,
					kind: values.kind,
					publishedAt: values.publishedAt,
					contentText: values.contentText,
					images: values.images,
					sourceLabel: values.sourceLabel,
					fetchedAt: values.fetchedAt,
				},
			})
			.run();
		if (values.images.length > 0) {
			// The helper awaits its own writes and swallows failures, so a slow
			// CDN never fails the note refresh; nothing is left unawaited.
			void this.autoSaveNoteImages(values).catch(() => undefined);
		}
	}

	// ── Artwork cache ────────────────────────────────────────────────────────

	/**
	 * Write one artwork image into the bounded cache. Prefers the first allowed
	 * URL. Refreshes an expired image; keeps a valid one untouched.
	 */
	private async cacheArtwork(appId: string, urls: string[]): Promise<void> {
		const existing = await this.artworkRow(appId);
		if (
			existing &&
			existing.expiresAt.getTime() > Date.now() &&
			existsSync(join(resolveGamingArtworkDir(), existing.fileName))
		) {
			return;
		}
		for (const candidate of urls.slice(0, 3)) {
			const fetched = await this.downloadArtwork(candidate);
			if (!fetched) continue;
			const dir = resolveGamingArtworkDir();
			await mkdir(dir, { recursive: true });
			const hash = createHash("sha256")
				.update(fetched.bytes)
				.digest("hex")
				.slice(0, 10);
			const fileName = `${appId}-${hash}.${fetched.ext}`;
			const fullPath = join(dir, fileName);
			await writeFile(fullPath, fetched.bytes);
			if (existing && existing.fileName !== fileName) {
				await rm(join(dir, existing.fileName), { force: true }).catch(
					() => undefined,
				);
			}
			const now = new Date();
			const days = clampInt(
				this.setting("gaming.artworkCacheDays", 30),
				1,
				365,
			);
			await this.db.db
				.insert(gamingArtwork)
				.values({
					appId,
					sourceUrl: candidate,
					fileName,
					contentType: fetched.contentType,
					bytes: fetched.bytes.byteLength,
					fetchedAt: now,
					expiresAt: new Date(now.getTime() + days * 86_400_000),
				})
				.onConflictDoUpdate({
					target: gamingArtwork.appId,
					set: {
						sourceUrl: candidate,
						fileName,
						contentType: fetched.contentType,
						bytes: fetched.bytes.byteLength,
						fetchedAt: now,
						expiresAt: new Date(now.getTime() + days * 86_400_000),
					},
				})
				.run();
			await this.enforceArtworkBounds();
			return;
		}
	}

	/** The cached artwork file for a game, or null (stale rows self-heal). */
	async artworkFile(
		appIdParam: string,
		authorized = true,
	): Promise<{ path: string; contentType: string } | null> {
		const appId = this.normalizeAppId(appIdParam);
		const game = await this.gameRow(appId);
		if (!game) return null;
		if (!authorized && game.source === "local") return null;
		const row = await this.artworkRow(appId);
		if (!row) return null;
		const path = join(resolveGamingArtworkDir(), row.fileName);
		try {
			const stat = statSync(path);
			if (!stat.isFile() || stat.size === 0) return null;
		} catch {
			return null;
		}
		return { path, contentType: row.contentType };
	}

	// ── Saved note images (explicit user ownership) ─────────────────────────

	/**
	 * Every image the user kept, newest first. This is user-owned data, not a
	 * cache: it survives note refresh, retention pruning, and Clear cache.
	 */
	async listSavedImages(): Promise<GamingSavedImage[]> {
		const rows = await this.db.db
			.select()
			.from(gamingSavedImages)
			.orderBy(desc(gamingSavedImages.savedAt));
		return rows.map((row) => this.toSavedImageDto(row));
	}

	/**
	 * Keep one validated image from a cached note. The URL must belong to that
	 * note, so a forged request cannot turn the engine into an image fetcher.
	 * Saving twice is idempotent (deterministic id).
	 */
	async saveNoteImage(input: GamingSaveImageInput): Promise<GamingSavedImage> {
		const noteId = (input?.noteId ?? "").trim();
		const url = (input?.url ?? "").trim();
		if (!noteId || noteId.length > 200 || !isSteamImageUrl(url)) {
			throw new BadRequestException(
				"gaming: a valid note id and Steam-CDN image URL are required",
			);
		}
		const note = await this.noteRow(noteId);
		if (!note) {
			throw new NotFoundException(`No cached note ${noteId}`);
		}
		const image = normalizeNoteImages(note.images).find(
			(candidate) => candidate.url === url,
		);
		if (!image) {
			throw new BadRequestException(
				"gaming: that image does not belong to the note",
			);
		}
		return this.storeSavedImage({
			noteId: note.id,
			appId: note.appId,
			noteTitle: note.title,
			noteUrl: note.url,
			url,
		});
	}

	/** Remove one saved image and its local file. Idempotent. */
	async deleteSavedImage(idParam: string): Promise<{ removed: boolean }> {
		const id = (idParam ?? "").trim();
		if (!id || id.length > 200) return { removed: false };
		const rows = await this.db.db
			.select()
			.from(gamingSavedImages)
			.where(eq(gamingSavedImages.id, id))
			.limit(1);
		const row = rows[0];
		if (!row) return { removed: false };
		await rm(join(resolveGamingImagesDir(), row.fileName), {
			force: true,
		}).catch(() => undefined);
		await this.db.db
			.delete(gamingSavedImages)
			.where(eq(gamingSavedImages.id, id))
			.run();
		return { removed: true };
	}

	/** Stream metadata for one saved image, or null when it is gone. */
	async savedImageFile(
		idParam: string,
	): Promise<{ path: string; contentType: string } | null> {
		const id = (idParam ?? "").trim();
		if (!id || id.length > 200) return null;
		const rows = await this.db.db
			.select()
			.from(gamingSavedImages)
			.where(eq(gamingSavedImages.id, id))
			.limit(1);
		const row = rows[0];
		if (!row) return null;
		const path = join(resolveGamingImagesDir(), row.fileName);
		try {
			const stat = statSync(path);
			if (!stat.isFile() || stat.size === 0) return null;
		} catch {
			return null;
		}
		return { path, contentType: row.contentType };
	}

	/** Save every image of a refreshed note when the user opted into auto-save. */
	private async autoSaveNoteImages(note: GamingNoteRow): Promise<void> {
		if (this.setting<boolean>("gaming.saveNoteImages", false) !== true) return;
		for (const image of normalizeNoteImages(note.images)) {
			try {
				await this.storeSavedImage({
					noteId: note.id,
					appId: note.appId,
					noteTitle: note.title,
					noteUrl: note.url,
					url: image.url,
				});
			} catch {
				// A failed auto-save must never fail the note refresh.
			}
		}
	}

	private async storeSavedImage(input: {
		noteId: string;
		appId: string;
		noteTitle: string;
		noteUrl: string;
		url: string;
	}): Promise<GamingSavedImage> {
		const id = `${input.noteId}:${createHash("sha256")
			.update(input.url)
			.digest("hex")
			.slice(0, 20)}`;
		const existing = await this.db.db
			.select()
			.from(gamingSavedImages)
			.where(eq(gamingSavedImages.id, id))
			.limit(1);
		if (existing[0]) return this.toSavedImageDto(existing[0]);

		const game = await this.gameRow(input.appId);
		const fetched = await this.downloadNoteImage(input.url);
		if (!fetched) {
			throw new ServiceUnavailableException({
				code: "GAMING_IMAGE_UNAVAILABLE",
				message: "That image could not be downloaded right now.",
			});
		}
		const fileName = `${createHash("sha256")
			.update(input.url)
			.digest("hex")
			.slice(0, 16)}.${fetched.ext}`;
		await writeFile(join(resolveGamingImagesDir(), fileName), fetched.bytes);
		const savedAt = new Date();
		const values = {
			id,
			appId: input.appId,
			noteId: input.noteId,
			gameTitle: game?.title ?? "",
			noteTitle: input.noteTitle,
			noteUrl: input.noteUrl,
			sourceUrl: input.url,
			fileName,
			contentType: fetched.contentType,
			bytes: fetched.bytes.byteLength,
			savedAt,
		};
		await this.db.db.insert(gamingSavedImages).values(values).run();
		await this.enforceSavedImageBounds();
		return this.toSavedImageDto({ ...values } as GamingSavedImageRow);
	}

	/** Keep user-kept images under both bounds (oldest evicted first). */
	private async enforceSavedImageBounds(): Promise<void> {
		const rows = await this.db.db
			.select()
			.from(gamingSavedImages)
			.orderBy(gamingSavedImages.savedAt);
		let totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
		let count = rows.length;
		for (const row of rows) {
			if (count <= MAX_SAVED_IMAGES && totalBytes <= MAX_SAVED_IMAGE_BYTES) {
				break;
			}
			await rm(join(resolveGamingImagesDir(), row.fileName), {
				force: true,
			}).catch(() => undefined);
			await this.db.db
				.delete(gamingSavedImages)
				.where(eq(gamingSavedImages.id, row.id))
				.run();
			totalBytes -= row.bytes;
			count -= 1;
		}
	}

	private toSavedImageDto(row: GamingSavedImageRow): GamingSavedImage {
		return {
			id: row.id,
			appId: row.appId,
			noteId: row.noteId,
			gameTitle: row.gameTitle,
			noteTitle: row.noteTitle,
			noteUrl: row.noteUrl,
			sourceUrl: row.sourceUrl,
			contentType: row.contentType,
			bytes: row.bytes,
			savedAt: row.savedAt.getTime(),
			fileUrl: `/gaming/images/${encodeURIComponent(row.id)}/file`,
		};
	}

	/** Bounded download of one validated note image. */
	private async downloadNoteImage(
		rawUrl: string,
	): Promise<{ bytes: Uint8Array; ext: string; contentType: string } | null> {
		if (!isSteamImageUrl(rawUrl)) return null;
		try {
			const res = await this.fetchImpl(rawUrl, {
				headers: {
					"user-agent":
						"Mozilla/5.0 (compatible; Vorynth/1.8; +https://github.com/omidnw/vorynth)",
				},
				redirect: "follow",
				signal: AbortSignal.timeout(20_000),
			});
			if (!res.ok) return null;
			const length = Number(res.headers.get("content-length") ?? "0");
			if (Number.isFinite(length) && length > MAX_SAVED_IMAGE_FILE_BYTES) {
				return null;
			}
			const buffer = new Uint8Array(await res.arrayBuffer());
			if (
				buffer.byteLength === 0 ||
				buffer.byteLength > MAX_SAVED_IMAGE_FILE_BYTES
			) {
				return null;
			}
			const ext = detectImageExtension(buffer);
			if (!ext) return null;
			const contentType = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
			return { bytes: buffer, ext, contentType };
		} catch {
			return null;
		}
	}

	private async noteRow(noteId: string): Promise<GamingNoteRow | undefined> {
		const rows = await this.db.db
			.select()
			.from(gamingNotes)
			.where(eq(gamingNotes.id, noteId))
			.limit(1);
		return rows[0];
	}

	/** Download + validate an image; null when it is not a safe image. */
	private async downloadArtwork(
		rawUrl: string,
	): Promise<{ bytes: Uint8Array; ext: string; contentType: string } | null> {
		let url: URL;
		try {
			url = new URL(rawUrl);
		} catch {
			return null;
		}
		if (url.protocol !== "https:") return null;
		if (
			!url.hostname.endsWith(STEAM_ARTWORK_HOST_SUFFIX) ||
			url.username ||
			url.password
		) {
			return null;
		}
		try {
			const res = await this.fetchImpl(url.toString(), {
				headers: {
					"user-agent":
						"Mozilla/5.0 (compatible; Vorynth/1.8; +https://github.com/omidnw/vorynth)",
				},
				redirect: "follow",
				signal: AbortSignal.timeout(20_000),
			});
			if (!res.ok) return null;
			const length = Number(res.headers.get("content-length") ?? "0");
			if (Number.isFinite(length) && length > MAX_ARTWORK_FILE_BYTES) {
				return null;
			}
			const buffer = new Uint8Array(await res.arrayBuffer());
			if (
				buffer.byteLength === 0 ||
				buffer.byteLength > MAX_ARTWORK_FILE_BYTES
			) {
				return null;
			}
			const ext = detectImageExtension(buffer);
			if (!ext) return null;
			// Trust the bytes, not the header: a mislabelled payload must not be
			// served under a declared type (we also send nosniff).
			const contentType = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
			return { bytes: buffer, ext, contentType };
		} catch {
			return null;
		}
	}

	/** Keep the artwork cache under both bounds (oldest evicted first). */
	private async enforceArtworkBounds(): Promise<void> {
		const rows = await this.db.db
			.select()
			.from(gamingArtwork)
			.orderBy(gamingArtwork.fetchedAt);
		let totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
		let count = rows.length;
		for (const row of rows) {
			if (count <= MAX_ARTWORK_FILES && totalBytes <= MAX_ARTWORK_BYTES) break;
			await rm(join(resolveGamingArtworkDir(), row.fileName), {
				force: true,
			}).catch(() => undefined);
			await this.db.db
				.delete(gamingArtwork)
				.where(eq(gamingArtwork.appId, row.appId))
				.run();
			totalBytes -= row.bytes;
			count -= 1;
		}
	}

	// ── Cache management ─────────────────────────────────────────────────────

	/**
	 * Clear every cached note and artwork file. Followed games stay. This is the
	 * explicit "Clear cache" control documented in Settings → Gaming; disabling
	 * the plugin does NOT call it.
	 */
	async clearCache(): Promise<GamingCacheStats> {
		// Deliberately allowed while the plugin is off: turning Gaming off keeps
		// cached data, and this is the user's explicit way to remove it.
		await this.db.db.delete(gamingNotes).run();
		const rows = await this.db.db.select().from(gamingArtwork);
		const dir = resolveGamingArtworkDir();
		for (const row of rows) {
			await rm(join(dir, row.fileName), { force: true }).catch(() => undefined);
		}
		await this.db.db.delete(gamingArtwork).run();
		// Sweep any leftover files (failed row writes / older versions).
		try {
			for (const file of await readdir(dir)) {
				await rm(join(dir, file), { force: true }).catch(() => undefined);
			}
		} catch {
			/* not created yet */
		}
		return this.cacheStats();
	}

	/** Retention + per-game cap + orphan artwork sweep. Runs at boot/refresh. */
	prune(): void {
		const cutoff = new Date(
			Date.now() - this.limits().retentionDays * 86_400_000,
		);
		this.db.rawDb
			.prepare("DELETE FROM gaming_notes WHERE fetched_at < ?")
			.run(cutoff.getTime());
		// Per-game cap: keep the newest N notes, delete the rest.
		const limit = this.limits().maxNotesPerGame;
		const games = this.db.rawDb
			.prepare("SELECT DISTINCT app_id FROM gaming_notes")
			.all() as Array<{ app_id: string }>;
		for (const game of games) {
			this.db.rawDb
				.prepare(
					`DELETE FROM gaming_notes
					 WHERE app_id = ?
					   AND id NOT IN (
					     SELECT id FROM gaming_notes
					     WHERE app_id = ?
					     ORDER BY published_at DESC
					     LIMIT ?
					   )`,
				)
				.run(game.app_id, game.app_id, limit);
		}
		this.pruneOrphanArtwork();
		this.resanitizeCachedNotes();
	}

	/**
	 * Re-clean notes cached by an older sanitizer and normalize image offsets.
	 *
	 * The text must be a fixed point of the sanitizer; if re-cleaning removes
	 * characters (e.g. extra blank lines left by an earlier image-marker
	 * build), image offsets are remapped. Any offset that would split a word is
	 * snapped back to a paragraph boundary. Idempotent and local-only.
	 */
	private resanitizeCachedNotes(): void {
		const rows = this.db.rawDb
			.prepare("SELECT id, content_text, images FROM gaming_notes")
			.all() as Array<{
			id: string;
			content_text: string;
			images: string | null;
		}>;
		const update = this.db.rawDb.prepare(
			"UPDATE gaming_notes SET content_text = ?, images = ? WHERE id = ?",
		);
		this.db.rawDb.transaction(() => {
			for (const row of rows) {
				const clean = sanitizeGamingText(row.content_text);
				const stored = normalizeNoteImages(parseStoredImages(row.images));
				const withText =
					clean === row.content_text
						? stored
						: remapNoteImages(row.content_text, clean, stored);
				const aligned = alignNoteImages(clean, withText);
				const imagesJson = JSON.stringify(aligned);
				if (clean !== row.content_text || imagesJson !== (row.images ?? "[]")) {
					update.run(clean, imagesJson, row.id);
				}
			}
		})();
	}

	private async pruneNotes(): Promise<void> {
		this.prune();
	}

	private pruneOrphanArtwork(): void {
		try {
			const rows = this.db.rawDb
				.prepare("SELECT app_id, file_name FROM gaming_artwork")
				.all() as Array<{ app_id: string; file_name: string }>;
			const dir = resolveGamingArtworkDir();
			for (const row of rows) {
				if (!existsSync(join(dir, row.file_name))) {
					this.db.rawDb
						.prepare("DELETE FROM gaming_artwork WHERE app_id = ?")
						.run(row.app_id);
				}
			}
		} catch {
			/* cache dir missing — nothing to sweep */
		}
	}

	cacheStats(): GamingCacheStats {
		const games = this.count("gaming_games");
		const notes = this.count("gaming_notes");
		const rows = this.db.rawDb
			.prepare("SELECT file_name, bytes FROM gaming_artwork")
			.all() as Array<{ file_name: string; bytes: number }>;
		const dir = resolveGamingArtworkDir();
		let artworkFiles = 0;
		let artworkBytes = 0;
		for (const row of rows) {
			if (existsSync(join(dir, row.file_name))) {
				artworkFiles += 1;
				artworkBytes += row.bytes;
			}
		}
		return { games, notes, artworkFiles, artworkBytes };
	}

	// ── Request gate (rate limit + backoff) ──────────────────────────────────

	private async runRequest<T>(fn: () => Promise<T>): Promise<T> {
		await this.beforeRequest();
		try {
			const result = await fn();
			this.backoffMs = 0;
			this.backoffUntil = 0;
			return result;
		} catch (err) {
			this.backoffMs = Math.min(
				Math.max(this.backoffMs * 2, BACKOFF_BASE_MS),
				BACKOFF_MAX_MS,
			);
			this.backoffUntil = Date.now() + this.backoffMs;
			throw err;
		}
	}

	private async beforeRequest(): Promise<void> {
		const now = Date.now();
		if (now < this.backoffUntil) {
			throw new ServiceUnavailableException({
				code: "GAMING_BACKOFF",
				message: "Steam requests are paused briefly after a failure.",
			});
		}
		const day = new Date(now).toISOString().slice(0, 10);
		if (this.requestDay !== day) {
			this.requestDay = day;
			this.requestsToday = 0;
		}
		if (this.requestsToday >= DAILY_REQUEST_CAP) {
			throw new ServiceUnavailableException({
				code: "GAMING_DAILY_CAP",
				message: "Daily Steam request limit reached.",
			});
		}
		const wait = this.lastRequestAt + this.minSpacingMs - now;
		if (wait > 0) await sleep(wait);
		this.lastRequestAt = Date.now();
		this.requestsToday += 1;
	}

	// ── Helpers ──────────────────────────────────────────────────────────────

	private async assertEnabled(): Promise<void> {
		if (!(await this.plugins.isEnabled(GAMING_PLUGIN_ID))) {
			throw new ConflictException({
				code: "GAMING_DISABLED",
				message: "Gaming is turned off in Settings.",
			});
		}
	}

	private setting<T>(key: string, fallback: T): T {
		const value = this.settings.getSetting<unknown>(key, fallback);
		return value === undefined || value === null ? fallback : (value as T);
	}

	private async resolveMissingTitle(row: GamingGameRow): Promise<{
		title: string;
		publisher: string | null;
		developer: string | null;
		storeUrl: string;
	} | null> {
		if (!/^Steam app \d+$/.test(row.title)) return null;
		// Local mode has no public lookup: import names come from ACF only.
		if (this.mode() === "local") return null;
		// Respect the Wikidata opt-out: no lookup when title search is off.
		if (!this.setting("gaming.titleSearch", true)) return null;
		try {
			const meta = await this.discovery.getGameByAppId(row.appId);
			if (!meta) return null;
			return {
				title: meta.title,
				publisher: meta.publisher,
				developer: meta.developer,
				storeUrl: this.provider.storeUrlFor(row.appId),
			};
		} catch (err) {
			this.logger.warn(
				`gaming title repair failed (${row.appId}): ${errMessage(err)}`,
			);
			return null;
		}
	}

	private resolveAppIdInput(input: FollowGamingGameInput): string | null {
		const rawId = input?.appId?.trim() ?? "";
		if (rawId) return this.normalizeAppId(rawId);
		const storeUrl = input?.storeUrl?.trim() ?? "";
		if (storeUrl) {
			const match = /\/app\/(\d{1,10})/i.exec(storeUrl);
			if (match?.[1]) return this.normalizeAppId(match[1]);
		}
		return null;
	}

	private normalizeAppId(appIdParam: string): string {
		const appId = (appIdParam ?? "").trim();
		if (!this.provider.validateAppId(appId)) {
			throw new ConflictException({
				code: "GAMING_APP_ID_INVALID",
				message: "A Steam AppID is a number, e.g. 730.",
			});
		}
		return appId;
	}

	private gameId(appId: string): string {
		return `${PROVIDER_ID}:${appId}`;
	}

	private async gameRow(appId: string): Promise<GamingGameRow | undefined> {
		const rows = await this.db.db
			.select()
			.from(gamingGames)
			.where(eq(gamingGames.id, this.gameId(appId)))
			.limit(1);
		return rows[0];
	}

	private async requireGameRow(appId: string): Promise<GamingGameRow> {
		const row = await this.gameRow(appId);
		if (!row) {
			throw new NotFoundException(`game ${appId} is not followed`);
		}
		return row;
	}

	private async artworkRow(
		appId: string,
	): Promise<GamingArtworkRow | undefined> {
		const rows = await this.db.db
			.select()
			.from(gamingArtwork)
			.where(eq(gamingArtwork.appId, appId))
			.limit(1);
		return rows[0];
	}

	private async recordError(appId: string, message: string): Promise<void> {
		await this.db.db
			.update(gamingGames)
			.set({ lastError: message.slice(0, 500) })
			.where(eq(gamingGames.id, this.gameId(appId)))
			.run();
	}

	private isDue(row: GamingGameRow): boolean {
		const last = row.lastRefreshedAt?.getTime() ?? 0;
		return Date.now() - last >= this.refreshIntervalMs;
	}

	private lastRefreshAt(): number | null {
		const row = this.db.rawDb
			.prepare("SELECT MAX(last_refreshed_at) AS last FROM gaming_games")
			.get() as { last: number | null } | undefined;
		return row?.last ?? null;
	}

	private count(table: "gaming_games" | "gaming_notes"): number {
		const row = this.db.rawDb
			.prepare(`SELECT COUNT(*) AS c FROM ${table}`)
			.get() as { c: number } | undefined;
		return row?.c ?? 0;
	}

	private noteCounts(): Map<string, number> {
		const rows = this.db.rawDb
			.prepare("SELECT app_id, COUNT(*) AS c FROM gaming_notes GROUP BY app_id")
			.all() as Array<{ app_id: string; c: number }>;
		return new Map(rows.map((row) => [row.app_id, row.c]));
	}

	private toGameDto(
		row: GamingGameRow,
		counts?: Map<string, number>,
		installed: boolean | null = null,
	): GamingGame {
		const noteCounts = counts ?? this.noteCounts();
		const art = this.db.rawDb
			.prepare(
				"SELECT file_name, fetched_at FROM gaming_artwork WHERE app_id = ?",
			)
			.get(row.appId) as { file_name: string; fetched_at: number } | undefined;
		const artworkCached = Boolean(
			art && existsSync(join(resolveGamingArtworkDir(), art.file_name)),
		);
		return {
			provider: PROVIDER_ID,
			appId: row.appId,
			title: row.title,
			publisher: row.publisher,
			developer: row.developer,
			storeUrl: row.storeUrl,
			artworkUrl: artworkCached
				? `/gaming/artwork/${row.appId}?v=${art?.fetched_at ?? 0}`
				: row.artworkUrl,
			artworkCached,
			installed,
			releaseDate: row.releaseDate,
			followedAt: row.followedAt.getTime(),
			lastRefreshedAt: row.lastRefreshedAt?.getTime() ?? null,
			lastError: row.lastError,
			noteCount: noteCounts.get(row.appId) ?? 0,
		};
	}

	private toNoteDto(row: GamingNoteRow): GamingNote {
		return {
			id: row.id,
			provider: PROVIDER_ID,
			appId: row.appId,
			providerItemId: row.providerItemId,
			title: row.title,
			url: row.url,
			author: row.author,
			feedName: row.feedName,
			feedType: row.feedType,
			tags: row.tags,
			kind: row.kind,
			publishedAt: row.publishedAt.getTime(),
			contentText: row.contentText,
			images: alignNoteImages(row.contentText, normalizeNoteImages(row.images)),
			sourceLabel: row.sourceLabel,
			fetchedAt: row.fetchedAt.getTime(),
		};
	}
}

/**
 * Normalize stored image data: v1.8.4 rows are `{url, offset}` objects, while
 * rows written by the first build are plain URL strings (`offset: null`).
 * URLs are re-validated so a hand-edited database cannot inject another host.
 */
function normalizeNoteImages(value: unknown): GamingNoteImage[] {
	if (!Array.isArray(value)) return [];
	const out: GamingNoteImage[] = [];
	for (const entry of value) {
		let url = "";
		let offset: number | null = null;
		if (typeof entry === "string") {
			url = entry;
		} else if (entry && typeof entry === "object") {
			const record = entry as { url?: unknown; offset?: unknown };
			url = typeof record.url === "string" ? record.url : "";
			offset =
				typeof record.offset === "number" &&
				Number.isFinite(record.offset) &&
				record.offset >= 0
					? Math.trunc(record.offset)
					: null;
		}
		if (!isSteamImageUrl(url)) continue;
		out.push({ url, offset });
		if (out.length >= MAX_NOTE_IMAGES) break;
	}
	return out;
}

/** Stored `gaming_notes.images` is JSON text; a broken value is simply empty. */
function parseStoredImages(value: string | null): unknown {
	if (!value) return [];
	try {
		return JSON.parse(value) as unknown;
	} catch {
		return [];
	}
}

// ── Module helpers ───────────────────────────────────────────────────────────

function clampInt(value: unknown, min: number, max: number): number {
	const n = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(n)) return min;
	return Math.min(Math.max(Math.trunc(n), min), max);
}

/** 0=exact, 1=prefix, 2=contains, 3=all tokens, 4=subsequence, -1=no match. */
function localTitleScore(name: string, query: string): number {
	const n = normalizeLocalTitle(name);
	const q = normalizeLocalTitle(query);
	if (!n || !q) return -1;
	if (n === q) return 0;
	if (n.startsWith(q)) return 1;
	if (n.includes(q)) return 2;
	const tokens = q.split(" ").filter(Boolean);
	if (tokens.length > 0 && tokens.every((token) => n.includes(token))) return 3;
	if (isSubsequence(q.replace(/\s+/g, ""), n.replace(/\s+/g, ""))) return 4;
	return -1;
}

function normalizeLocalTitle(value: string): string {
	return value
		.normalize("NFKC")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function isSubsequence(needle: string, haystack: string): boolean {
	let index = 0;
	for (const char of haystack) {
		if (char === needle[index]) index += 1;
		if (index >= needle.length) return true;
	}
	return needle.length === 0;
}

function errMessage(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Detect a real raster image from its magic bytes. SVG is deliberately not
 * accepted (it can carry script), and neither is a mislabelled payload.
 */
export function detectImageExtension(bytes: Uint8Array): string | null {
	if (bytes.length < 12) return null;
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return "jpg";
	}
	if (
		bytes[0] === 0x89 &&
		bytes[1] === 0x50 &&
		bytes[2] === 0x4e &&
		bytes[3] === 0x47 &&
		bytes[4] === 0x0d &&
		bytes[5] === 0x0a &&
		bytes[6] === 0x1a &&
		bytes[7] === 0x0a
	) {
		return "png";
	}
	if (
		bytes[0] === 0x52 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x46 &&
		bytes[8] === 0x57 &&
		bytes[9] === 0x45 &&
		bytes[10] === 0x42 &&
		bytes[11] === 0x50
	) {
		return "webp";
	}
	if (
		bytes[0] === 0x47 &&
		bytes[1] === 0x49 &&
		bytes[2] === 0x46 &&
		bytes[3] === 0x38 &&
		(bytes[4] === 0x37 || bytes[4] === 0x39) &&
		bytes[5] === 0x61
	) {
		return "gif";
	}
	return null;
}
