import {
	BadRequestException,
	Body,
	Controller,
	Delete,
	Get,
	Header,
	Inject,
	NotFoundException,
	Param,
	Patch,
	Post,
	Query,
	Req,
	Res,
	UseGuards,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { createReadStream, statSync } from "node:fs";
import type {
	FollowGamingGameInput,
	GamingCacheStats,
	GamingDataDeletionResult,
	GamingDataTarget,
	GamingGame,
	GamingGameDetails,
	GamingNotesResponse,
	GamingRefreshResult,
	GamingRegionalPrice,
	GamingSavedImage,
	GamingSaveImageInput,
	GamingSearchResponse,
	GamingStatus,
	SteamLocalApp,
	SteamLocalImportResult,
	SteamLocalStatus,
	SteamOwnedGamesInput,
	SteamOwnedGamesResult,
	SteamStoreSearchResponse,
} from "@vorynth/types";
import { GamingService } from "./gaming.service.js";
import { SteamStoreService } from "./steam-store.service.js";
import { LocalCapabilityService } from "../../common/security/local-capability.js";
import { LocalCapabilityGuard } from "../../common/security/local-capability.guard.js";

/**
 * Gaming endpoints (v1.8.4) — the bundled System Plugin.
 *
 *   GET    /gaming/status              plugin state, cache footprint, limits
 *   GET    /gaming/search?q=           title → AppID via Wikidata (or manual mode)
 *   GET    /gaming/games               followed games
 *   POST   /gaming/games               follow { appId } or { storeUrl }
 *   PATCH  /gaming/games/:appId/favorite  pin/unpin a followed game
 *   DELETE /gaming/games/:appId        unfollow + delete its cache
 *   GET    /gaming/games/:appId/notes?refresh=1  cached notes (+ live refresh)
 *   POST   /gaming/games/:appId/artwork  explicit bounded Steam artwork fetch
 *   POST   /gaming/refresh?force=true  refresh every followed game now
 *   DELETE /gaming/cache               clear cached notes/artwork, keep games
 *   GET    /gaming/artwork/:appId      the bounded local artwork file
 *
 * Every route except `/status` refuses while the plugin is disabled — turning
 * Gaming off in Settings stops all requests and hides the page, but leaves
 * cached data in place until the user clears it.
 */
@Controller("gaming")
export class GamingController {
	constructor(
		@Inject(GamingService) private readonly gaming: GamingService,
		@Inject(SteamStoreService)
		private readonly store: SteamStoreService,
		@Inject(LocalCapabilityService)
		private readonly capability: LocalCapabilityService,
	) {}

	private authorized(req: FastifyRequest): boolean {
		return this.capability.isAuthorized(req.headers);
	}

	@Get("status")
	@Header("Cache-Control", "no-store")
	status(@Req() req: FastifyRequest): Promise<GamingStatus> {
		return this.gaming.status(this.authorized(req));
	}

	@Get("search")
	@Header("Cache-Control", "no-store")
	search(
		@Query("q") q: string | undefined,
		@Req() req: FastifyRequest,
	): Promise<GamingSearchResponse> {
		return this.gaming.search(q ?? "", this.authorized(req));
	}

	@Get("games")
	@Header("Cache-Control", "no-store")
	games(@Req() req: FastifyRequest): Promise<GamingGame[]> {
		return this.gaming.listGames(this.authorized(req));
	}

	@Post("games")
	follow(
		@Body() body: FollowGamingGameInput,
		@Req() req: FastifyRequest,
	): Promise<GamingGame> {
		return this.gaming.follow(body ?? {}, this.authorized(req));
	}

	@Delete("games/:appId")
	unfollow(
		@Param("appId") appId: string,
		@Req() req: FastifyRequest,
	): Promise<{ removed: boolean }> {
		return this.gaming.unfollow(appId, this.authorized(req));
	}

	/** v1.8.5 — pin/unpin one followed game (user-owned favorite). */
	@Patch("games/:appId/favorite")
	@Header("Cache-Control", "no-store")
	favorite(
		@Param("appId") appId: string,
		@Body() body: { favorite?: unknown },
		@Req() req: FastifyRequest,
	): Promise<GamingGame> {
		const favorite = body?.favorite;
		if (typeof favorite !== "boolean") {
			throw new BadRequestException({
				code: "GAMING_INVALID_FAVORITE",
				message: "Send { favorite: true } or { favorite: false }.",
			});
		}
		return this.gaming.setFavorite(appId, favorite, this.authorized(req));
	}

	/** v1.8.5 — Settings: unfollow every game (explicit, confirmed in the UI). */
	@Delete("games")
	@UseGuards(LocalCapabilityGuard)
	unfollowAll(): Promise<{ removed: number }> {
		return this.gaming.unfollowAll();
	}

	/** v1.8.5 — public Steam Store details for a followed game. */
	@Get("games/:appId/details")
	@Header("Cache-Control", "no-store")
	async details(
		@Param("appId") appId: string,
		@Req() req: FastifyRequest,
	): Promise<GamingGameDetails | null> {
		return this.gaming.gameDetails(appId, this.authorized(req));
	}

	/** v1.8.6 — one Steam region's public price for a followed game. */
	@Get("games/:appId/price")
	@Header("Cache-Control", "no-store")
	async price(
		@Param("appId") appId: string,
		@Query("region") region: string | undefined,
		@Req() req: FastifyRequest,
	): Promise<GamingRegionalPrice | null> {
		return this.gaming.gamePrice(appId, region ?? "", this.authorized(req));
	}

	/** v1.8.5 — explicit per-category Gaming data removal (Settings). */
	@Delete("data")
	@UseGuards(LocalCapabilityGuard)
	deleteData(
		@Query("target") target: string | undefined,
	): Promise<GamingDataDeletionResult> {
		return this.gaming.deleteData((target ?? "") as GamingDataTarget);
	}

	@Get("games/:appId/notes")
	@Header("Cache-Control", "no-store")
	notes(
		@Param("appId") appId: string,
		@Query("refresh") refresh: string | undefined,
		@Query("force") force: string | undefined,
		@Req() req: FastifyRequest,
	): Promise<GamingNotesResponse> {
		return this.gaming.notes(
			appId,
			{
				refresh: refresh === "1" || refresh === "true",
				force: force === "1" || force === "true",
			},
			this.authorized(req),
		);
	}

	/** Force one game's notes to refresh now (the page's Refresh button). */
	@Post("games/:appId/refresh")
	async refreshOne(
		@Param("appId") appId: string,
		@Req() req: FastifyRequest,
	): Promise<{ refreshed: boolean }> {
		return {
			refreshed: await this.gaming.refreshGame(
				appId,
				{ force: true },
				this.authorized(req),
			),
		};
	}

	@Post("refresh")
	refresh(
		@Query("force") force: string | undefined,
		@Req() req: FastifyRequest,
	): Promise<GamingRefreshResult> {
		return this.gaming.refreshAll(
			force === "1" || force === "true",
			this.authorized(req),
		);
	}

	/** Clearing cached note/artwork bytes is a private desktop operation. */
	@Delete("cache")
	@UseGuards(LocalCapabilityGuard)
	clearCache(): Promise<GamingCacheStats> {
		return this.gaming.clearCache();
	}

	/** Explicit public Steam Store search — independent of local opt-in. */
	@Get("store/search")
	@Header("Cache-Control", "no-store")
	storeSearch(@Query("q") q?: string): Promise<SteamStoreSearchResponse> {
		return this.store.search(q ?? "");
	}

	/** Optional documented GetOwnedGames lookup (memory-only credentials). */
	@Post("steam/owned")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	ownedGames(
		@Body() body: SteamOwnedGamesInput,
	): Promise<SteamOwnedGamesResult> {
		return this.store.ownedGames(body ?? ({} as SteamOwnedGamesInput));
	}

	/** The cached account library for one SteamID64 (no key, no network). */
	@Get("steam/owned")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	cachedOwnedGames(
		@Query("steamId") steamId?: string,
	): Promise<SteamOwnedGamesResult | null> {
		return this.store.cachedOwnedGames(steamId ?? "");
	}

	/** Forget the cached account library for one SteamID64. */
	@Delete("steam/owned")
	@UseGuards(LocalCapabilityGuard)
	clearOwnedGames(
		@Query("steamId") steamId?: string,
	): Promise<{ removed: boolean }> {
		return this.store.clearOwnedCache(steamId ?? "");
	}

	// ── Optional local Steam mode (v1.8.4) ───────────────────────────────────
	// Every route below reads Steam-local metadata or changes local consent;
	// all require the trusted desktop capability (fail closed).

	/** Presence + opt-in + last scan summary. Presence only before opt-in. */
	@Get("steam/status")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	steamStatus(): Promise<SteamLocalStatus> {
		return this.gaming.steamStatus();
	}

	/** Explicit opt-in — the first time library metadata is read. */
	@Post("steam/enable")
	@UseGuards(LocalCapabilityGuard)
	enableSteam(): Promise<SteamLocalStatus> {
		return this.gaming.enableSteamMode();
	}

	/** Explicit disconnect / manual return to Public mode. */
	@Post("steam/disable")
	@UseGuards(LocalCapabilityGuard)
	disableSteam(): Promise<SteamLocalStatus> {
		return this.gaming.disableSteamMode();
	}

	/** Reviewable installed-app list (libraryfolders + appmanifest only). */
	@Get("steam/library")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	localLibrary(@Query("force") force?: string): Promise<SteamLocalApp[]> {
		return this.gaming.localLibrary(force === "1" || force === "true");
	}

	/** Local-only title search — never calls Wikidata or Steam. */
	@Get("steam/search")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	localSearch(@Query("q") q?: string): Promise<SteamLocalApp[]> {
		return this.gaming.searchLocal(q ?? "");
	}

	/** Import selected installed games (no discovery/metadata/notes calls). */
	@Post("steam/import")
	@UseGuards(LocalCapabilityGuard)
	importLocal(
		@Body() body: { appIds?: string[] },
	): Promise<SteamLocalImportResult> {
		const ids = Array.isArray(body?.appIds) ? body.appIds : [];
		if (ids.length === 0) {
			throw new BadRequestException("gaming: appIds is required");
		}
		if (ids.length > 500) {
			throw new BadRequestException("gaming: import at most 500 games at once");
		}
		return this.gaming.importLocal(ids);
	}

	/** Explicit, bounded Steam artwork fetch (no caller-supplied URL). */
	@Post("games/:appId/artwork")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	refreshArtwork(@Param("appId") appId: string): Promise<GamingGame> {
		return this.gaming.refreshArtwork(appId);
	}

	// ── User-kept note images (private desktop ownership) ────────────────────

	/** Every image the user explicitly kept, newest first. */
	@Get("images")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	savedImages(): Promise<GamingSavedImage[]> {
		return this.gaming.listSavedImages();
	}

	/** Keep one validated image from a cached note (idempotent). */
	@Post("images")
	@UseGuards(LocalCapabilityGuard)
	@Header("Cache-Control", "no-store")
	saveImage(@Body() body: GamingSaveImageInput): Promise<GamingSavedImage> {
		return this.gaming.saveNoteImage(body ?? ({} as GamingSaveImageInput));
	}

	/** Remove one saved image and its local file. */
	@Delete("images/:id")
	@UseGuards(LocalCapabilityGuard)
	deleteImage(@Param("id") id: string): Promise<{ removed: boolean }> {
		return this.gaming.deleteSavedImage(id);
	}

	/** Stream one saved image; only the trusted desktop may read it. */
	/** v1.8.5 — trusted proxy for a note image download (allowlisted CDN). */
	@Get("images/source")
	@UseGuards(LocalCapabilityGuard)
	async imageSource(
		@Query("url") url: string | undefined,
		@Res() reply: FastifyReply,
	): Promise<void> {
		const file = await this.gaming.noteImageBytes(url ?? "");
		reply
			.header("Content-Type", file.contentType)
			.header("Content-Length", String(file.bytes.byteLength))
			.header("Cache-Control", "no-store")
			.send(Buffer.from(file.bytes));
	}

	@Get("images/:id/file")
	@UseGuards(LocalCapabilityGuard)
	async savedImageFile(
		@Param("id") id: string,
		@Res() reply: FastifyReply,
	): Promise<unknown> {
		const file = await this.gaming.savedImageFile(id);
		if (!file) {
			throw new NotFoundException(`No saved image ${id}`);
		}
		let bytes: number;
		try {
			bytes = statSync(file.path).size;
		} catch {
			bytes = 0;
		}
		if (bytes <= 0) {
			throw new NotFoundException(`No saved image ${id}`);
		}
		reply
			.header("Content-Type", file.contentType)
			.header("Content-Length", String(bytes))
			.header("Cache-Control", "private, no-store")
			.header("X-Content-Type-Options", "nosniff");
		return reply.send(createReadStream(file.path));
	}

	/** Stream the locally cached artwork (no remote proxy, no redirects). */
	@Get("artwork/:appId")
	async artwork(
		@Param("appId") appId: string,
		@Req() req: FastifyRequest,
		@Res() reply: FastifyReply,
	): Promise<unknown> {
		const file = await this.gaming.artworkFile(appId, this.authorized(req));
		if (!file) {
			throw new NotFoundException(`No cached artwork for ${appId}`);
		}
		let bytes: number;
		try {
			bytes = statSync(file.path).size;
		} catch {
			bytes = 0;
		}
		if (bytes <= 0) {
			throw new NotFoundException(`No cached artwork for ${appId}`);
		}
		reply
			.header("Content-Type", file.contentType)
			.header("Content-Length", String(bytes))
			.header("Cache-Control", "private, no-store")
			.header("X-Content-Type-Options", "nosniff");
		return reply.send(createReadStream(file.path));
	}
}
