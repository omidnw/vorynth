import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import { createTestDb, type TestDb } from "../helpers/db.js";
import { DatabaseService } from "../../src/db/database.service.js";
import { ADAPTER_MANIFESTS } from "../../src/modules/plugins/plugins.manifests.js";
import {
	classifySteamNote,
	isValidSteamAppId,
} from "../../src/modules/gaming/steam.provider.js";
import {
	alignNoteImages,
	decodeGamingEntities,
	extractGamingImages,
	isSteamImageUrl,
	sanitizeGamingNote,
	sanitizeGamingText,
	sanitizeGamingTitle,
} from "../../src/modules/gaming/gaming.sanitize.js";
import {
	detectImageExtension,
	GamingService,
	type GamingPluginGate,
	type GamingScheduler,
	type GamingSettingsReader,
	type GamingServiceOptions,
} from "../../src/modules/gaming/gaming.service.js";
import type {
	GamingProvider,
	GamingProviderNote,
} from "../../src/modules/gaming/gaming.provider.js";
import type {
	GamingDiscovery,
	GamingDiscoveryGame,
} from "../../src/modules/gaming/gaming.discovery.js";
import type { GamingSearchResult } from "@vorynth/types";

/**
 * Gaming (v1.8.4) — the bundled System Plugin's engine behavior:
 * follow/dedup, provider-signal classification, sanitization, the bounded
 * artwork cache, offline/expiry behavior, rate/backoff, and the Settings
 * toggle gate. All network access is stubbed.
 */

const ARTWORK =
	"https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg";

function note(overrides: Partial<GamingProviderNote> = {}): GamingProviderNote {
	return {
		providerItemId: "gid-1",
		title: "Counter-Strike 2 Update",
		url: "https://store.steampowered.com/news/app/730/view/gid-1",
		author: "Vitaliy",
		feedName: "steam_community_announcements",
		feedType: 1,
		tags: ["patchnotes"],
		kind: "patch",
		publishedAt: Date.UTC(2026, 0, 2),
		contentText: "Fixed a ledge in Long A.",
		sourceLabel: "Community Announcements",
		...overrides,
	};
}

class StubProvider implements GamingProvider {
	readonly id = "steam" as const;
	readonly displayName = "Steam";
	readonly attribution = "Steam (Valve)";
	notes: GamingProviderNote[] | null = [note()];
	calls = { notes: 0 };

	validateAppId(appId: string): boolean {
		return isValidSteamAppId(appId);
	}
	storeUrlFor(appId: string): string {
		return `https://store.steampowered.com/app/${appId}/`;
	}
	artworkUrlsFor(): string[] {
		return [ARTWORK];
	}
	async getNotes(): Promise<GamingProviderNote[] | null> {
		this.calls.notes += 1;
		return this.notes;
	}
}

class StubDiscovery implements GamingDiscovery {
	readonly id = "wikidata" as const;
	readonly label = "Wikidata";
	readonly attribution = "Game discovery: Wikidata (CC0).";
	results: GamingSearchResult[] = [
		{
			provider: "steam",
			appId: "730",
			title: "Counter-Strike 2",
			entityId: "Q111165107",
			description: "2023 video game",
			publisher: "Valve Corporation",
			developer: "Valve Corporation",
		},
	];
	game: GamingDiscoveryGame | null = {
		entityId: "Q111165107",
		appId: "730",
		title: "Counter-Strike 2",
		description: "2023 video game",
		publisher: "Valve Corporation",
		developer: "Valve Corporation",
	};
	fail = false;
	gamesByAppId: Record<string, GamingDiscoveryGame | null> = {
		"730": {
			entityId: "Q111165107",
			appId: "730",
			title: "Counter-Strike 2",
			description: "2023 video game",
			publisher: "Valve Corporation",
			developer: "Valve Corporation",
		},
	};
	calls = { search: 0, game: 0, appId: 0 };

	async searchByTitle(): Promise<GamingSearchResult[]> {
		this.calls.search += 1;
		if (this.fail) throw new Error("wikidata down");
		return this.results;
	}
	async getGame(): Promise<GamingDiscoveryGame | null> {
		this.calls.game += 1;
		if (this.fail) throw new Error("wikidata down");
		return this.game;
	}
	async getGameByAppId(appId: string): Promise<GamingDiscoveryGame | null> {
		this.calls.appId += 1;
		if (this.fail) throw new Error("wikidata down");
		return this.gamesByAppId[appId] ?? null;
	}
}

function settingsReader(
	overrides: Record<string, unknown> = {},
): GamingSettingsReader {
	const values: Record<string, unknown> = { ...overrides };
	return {
		getSetting<T>(key: string, fallback: T): T {
			return key in values ? (values[key] as T) : fallback;
		},
		setSetting(key: string, value: unknown): void {
			values[key] = value;
		},
	};
}

const noopScheduler: GamingScheduler = { every: () => () => undefined };

interface Harness {
	db: TestDb;
	service: GamingService;
	provider: StubProvider;
	discovery: StubDiscovery;
	gate: { enabled: boolean };
	fetchCalls: string[];
}

function makeHarness(
	options: {
		settings?: Record<string, unknown>;
		provider?: StubProvider;
		discovery?: StubDiscovery;
		artworkResponse?: () => Response;
		steamRoots?: string[];
		serviceOptions?: GamingServiceOptions;
	} = {},
): Harness {
	const db = createTestDb();
	process.env.VORYNTH_DATA_DIR = db.dir;
	const provider = options.provider ?? new StubProvider();
	const discovery = options.discovery ?? new StubDiscovery();
	const gate = { enabled: true };
	const pluginGate: GamingPluginGate = {
		isEnabled: async (id: string) => (id === "gaming" ? gate.enabled : false),
	};
	const fetchCalls: string[] = [];
	const fetchImpl = (async (input: RequestInfo | URL) => {
		fetchCalls.push(String(input));
		return options.artworkResponse ? options.artworkResponse() : pngResponse();
	}) as typeof fetch;
	const service = new GamingService(
		db.service,
		settingsReader(options.settings),
		pluginGate,
		noopScheduler,
		provider,
		{
			minSpacingMs: 0,
			disableScheduler: true,
			fetchImpl,
			discovery,
			steamRoots: options.steamRoots,
			localScanTtlMs: 0,
			...(options.serviceOptions ?? {}),
		},
	);
	return { db, service, provider, discovery, gate, fetchCalls };
}

/**
 * Re-open the same on-disk DB + data dir after closing the previous connection,
 * to prove cached files survive a restart. Fresh in-memory provider stubs; no
 * network or real user data.
 */
function reopenHarness(
	previous: Harness,
	options: { steamRoots?: string[]; artworkResponse?: () => Response } = {},
): Harness {
	const service = new DatabaseService(join(previous.db.dir, "test.sqlite"));
	service.onModuleInit();
	process.env.VORYNTH_DATA_DIR = previous.db.dir;
	const provider = new StubProvider();
	const discovery = new StubDiscovery();
	const gate = { enabled: true };
	const pluginGate: GamingPluginGate = {
		isEnabled: async (id: string) => (id === "gaming" ? gate.enabled : false),
	};
	const fetchCalls: string[] = [];
	const fetchImpl = (async (input: RequestInfo | URL) => {
		fetchCalls.push(String(input));
		return options.artworkResponse ? options.artworkResponse() : pngResponse();
	}) as typeof fetch;
	const svc = new GamingService(
		service,
		settingsReader(),
		pluginGate,
		noopScheduler,
		provider,
		{
			minSpacingMs: 0,
			disableScheduler: true,
			fetchImpl,
			discovery,
			steamRoots: options.steamRoots,
			localScanTtlMs: 0,
		},
	);
	return {
		db: { service, dir: previous.db.dir, close: () => service.close() },
		service: svc,
		provider,
		discovery,
		gate,
		fetchCalls,
	};
}

/** PNG signature + enough bytes for magic detection. */
function pngBytes(seed = 0): Uint8Array {
	return new Uint8Array([
		0x89,
		0x50,
		0x4e,
		0x47,
		0x0d,
		0x0a,
		0x1a,
		0x0a,
		0x00,
		0x00,
		0x00,
		0x0d,
		0x49,
		0x48,
		0x44,
		0x52,
		seed & 0xff,
	]);
}

function pngResponse(seed = 0): Response {
	return new Response(pngBytes(seed), {
		status: 200,
		headers: { "content-type": "image/png" },
	});
}

const ORIGINAL_DATA_DIR = process.env.VORYNTH_DATA_DIR;

afterEach(() => {
	if (ORIGINAL_DATA_DIR === undefined) delete process.env.VORYNTH_DATA_DIR;
	else process.env.VORYNTH_DATA_DIR = ORIGINAL_DATA_DIR;
	for (const dir of steamDirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

// ── Synthetic Steam library fixtures (never the real Steam folder) ──────────
const steamDirs: string[] = [];

function makeSteamRoot(): string {
	const dir = mkdtempSync(join(tmpdir(), "vorynth-steam-svc-"));
	steamDirs.push(dir);
	mkdirSync(join(dir, "steamapps"));
	return dir;
}

function writeManifest(root: string, appId: string, name: string): void {
	writeFileSync(
		join(root, "steamapps", `appmanifest_${appId}.acf`),
		`"AppState" { "appid" "${appId}" "name" "${name}" "installdir" "game" }`,
		"utf8",
	);
}

function writeLibraryFolders(root: string, paths: string[]): void {
	writeFileSync(
		join(root, "steamapps", "libraryfolders.vdf"),
		`"libraryfolders" { ${paths
			.map((path, index) => `"${index}" { "path" "${path}" }`)
			.join(" ")} }`,
		"utf8",
	);
}

function writeLoginUsers(
	root: string,
	users: Array<{
		steamId64: string;
		personaName: string;
		mostRecent?: boolean;
		timestamp?: number;
	}>,
): void {
	mkdirSync(join(root, "config"), { recursive: true });
	const body = users
		.map(
			(user) =>
				`"${user.steamId64}" { "AccountName" "account" "PersonaName" "${
					user.personaName
				}"${user.mostRecent ? ' "MostRecent" "1"' : ""} "timestamp" "${
					user.timestamp ?? 0
				}" "AutoLogin" "1" }`,
		)
		.join(" ");
	writeFileSync(
		join(root, "config", "loginusers.vdf"),
		`"users" { ${body} }`,
		"utf8",
	);
}

describe("gaming — follow & identity", () => {
	it("follows by AppID, resolves its name, is idempotent, and accepts a store URL", async () => {
		const h = makeHarness();
		try {
			const first = await h.service.follow({ appId: "730" });
			expect(first.appId).toBe("730");
			// Adding by AppID resolves the game's name/publisher via Wikidata.
			expect(first.title).toBe("Counter-Strike 2");
			expect(first.publisher).toBe("Valve Corporation");
			expect(h.discovery.calls.appId).toBe(1);
			expect(first.noteCount).toBe(1);
			const again = await h.service.follow({ appId: "730" });
			expect(again.appId).toBe("730");
			expect(await h.service.listGames()).toHaveLength(1);
			const fromUrl = await h.service.follow({
				storeUrl: "https://store.steampowered.com/app/570/Dota_2/",
			});
			expect(fromUrl.appId).toBe("570");
			// No Wikidata item for this fixture id → honest neutral label.
			expect(fromUrl.title).toBe("Steam app 570");
		} finally {
			h.db.close();
		}
	});

	it("does not resolve by AppID when the Wikidata lookup is off", async () => {
		const h = makeHarness({ settings: { "gaming.titleSearch": false } });
		try {
			const game = await h.service.follow({ appId: "730" });
			expect(game.title).toBe("Steam app 730");
			expect(h.discovery.calls.appId).toBe(0);
		} finally {
			h.db.close();
		}
	});

	it("rejects a non-numeric AppID", async () => {
		const h = makeHarness();
		try {
			await expect(
				h.service.follow({ appId: "half-life" }),
			).rejects.toBeInstanceOf(ConflictException);
		} finally {
			h.db.close();
		}
	});

	it("follows a Wikidata result and re-verifies its Steam AppID", async () => {
		const h = makeHarness();
		try {
			const game = await h.service.follow({
				entityId: "Q111165107",
				appId: "730",
			});
			expect(game.title).toBe("Counter-Strike 2");
			expect(game.publisher).toBe("Valve Corporation");
			expect(h.discovery.calls.game).toBe(1);

			// Enriching an existing manual follow keeps one game row.
			const enriched = await h.service.follow({
				entityId: "Q111165107",
				appId: "730",
			});
			expect(enriched.title).toBe("Counter-Strike 2");
			expect(await h.service.listGames()).toHaveLength(1);

			// An entity whose P1733 is 730 cannot be followed as 999.
			await expect(
				h.service.follow({ entityId: "Q111165107", appId: "999" }),
			).rejects.toMatchObject({
				response: { code: "GAMING_ENTITY_MISMATCH" },
			});
		} finally {
			h.db.close();
		}
	});

	it("keeps a neutral AppID label when no discovery item is supplied", async () => {
		const h = makeHarness();
		try {
			const game = await h.service.follow({ appId: "999" });
			expect(game.title).toBe("Steam app 999");
			expect(game.publisher).toBeNull();
			// Artwork is derived from the AppID; notes still arrive.
			expect(game.artworkCached).toBe(true);
			expect(game.noteCount).toBe(1);
			expect(game.lastRefreshedAt).not.toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("repairs a neutral AppID label on the next refresh", async () => {
		const h = makeHarness();
		try {
			const game = await h.service.follow({ appId: "999" });
			expect(game.title).toBe("Steam app 999");
			// Wikidata gains/finishes the item: a refresh upgrades the label.
			h.discovery.gamesByAppId["999"] = {
				entityId: "Q999",
				appId: "999",
				title: "Example Game",
				description: "video game",
				publisher: "Example Studio",
				developer: "Example Studio",
			};
			expect(await h.service.refreshGame("999", { force: true })).toBe(true);
			const games = await h.service.listGames();
			expect(games[0]?.title).toBe("Example Game");
			expect(games[0]?.publisher).toBe("Example Studio");
		} finally {
			h.db.close();
		}
	});

	it("refuses a discovery-only follow when Wikidata is unreachable", async () => {
		const discovery = new StubDiscovery();
		discovery.fail = true;
		const h = makeHarness({ discovery });
		try {
			await expect(
				h.service.follow({ entityId: "Q111165107" }),
			).rejects.toMatchObject({
				response: { code: "GAMING_DISCOVERY_UNAVAILABLE" },
			});
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — classification", () => {
	it("uses only provider signals", () => {
		expect(classifySteamNote(1, ["patchnotes"])).toBe("patch");
		expect(classifySteamNote(1, [])).toBe("announcement");
		expect(classifySteamNote(0, [])).toBe("external");
		// A "patch" word in prose never classifies — only the provider tag does.
		expect(classifySteamNote(1, ["mod_reviewed"])).toBe("announcement");
		expect(classifySteamNote(0, ["patchnotes"])).toBe("patch");
	});

	it("dedups by the provider item id, not title or date", async () => {
		const provider = new StubProvider();
		provider.notes = [
			note({ providerItemId: "gid-1", title: "Same title" }),
			note({ providerItemId: "gid-1", title: "Updated title" }),
			note({ providerItemId: "gid-2", title: "Same title" }),
		];
		const h = makeHarness({ provider });
		try {
			await h.service.follow({ appId: "730" });
			const result = await h.service.notes("730");
			expect(result.notes).toHaveLength(2);
			const first = result.notes.find((n) => n.providerItemId === "gid-1");
			// The later payload updates the row instead of duplicating it.
			expect(first?.title).toBe("Updated title");
			expect(result.notes.every((n) => n.id.startsWith("steam:"))).toBe(true);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — sanitization", () => {
	it("strips HTML, BBCode and embeds; keeps readable text", () => {
		const raw =
			'[p]Hello &amp; welcome[/p]<script>alert("x")</script>' +
			'<img src="https://evil.test/a.png"><br>[list][*]One[*]Two[/list]' +
			"[url=https://x.test]A link[/url]";
		const text = sanitizeGamingText(raw);
		expect(text).not.toContain("<");
		expect(text).not.toContain(">");
		expect(text).not.toContain("[p]");
		expect(text).not.toContain("alert");
		expect(text).not.toContain("evil.test");
		expect(text).toContain("Hello & welcome");
		expect(text).toContain("• One");
		expect(text).toContain("A link");
	});

	it("drops Steam image/video blocks and clan placeholders without URL debris", () => {
		const raw = [
			"Intro paragraph.",
			"",
			"[img]{STEAM_CLAN_IMAGE}/3703047/882f6398bbe0c283cb33d57a3c18160c5d5a9f00.png[/img]",
			"",
			'[img src="{STEAM_CLAN_IMAGE}/3703047/1477d1a3748ef268c4b431dd4af64cf4ad8ffdd7.png"][/img]',
			"",
			"[img]",
			"https://clan.fastly.steamstatic.com/images/3381077/4ccfe4f44119ac6ddd5cd39d24c907dd11f4c70a.png",
			"[/img]",
			"",
			'[img src"',
			"{STEAM_CLAN_IMAGE}/3703047/98be0d0a60eca8edbad91ec0050918f83ea462e2.png",
			"]",
			"",
			"Outro paragraph.",
		].join("\n");
		const text = sanitizeGamingText(raw);
		expect(text).not.toMatch(/STEAM_CLAN_IMAGE/i);
		expect(text).not.toContain("[img");
		expect(text).not.toContain("[/img]");
		expect(text).not.toContain("clan.fastly");
		expect(text).not.toContain(".png");
		expect(text).toContain("Intro paragraph.");
		expect(text).toContain("Outro paragraph.");
		expect(text).toBe("Intro paragraph.\n\nOutro paragraph.");
	});

	it("removes video blocks and image-only bodies cleanly", () => {
		const video =
			'[video webm="https://clan.fastly.steamstatic.com/a.webm" mp4="https://clan.fastly.steamstatic.com/a.mp4" poster="https://clan.fastly.steamstatic.com/a.png" autoplay="true"][/video]\n\nText after video.';
		expect(sanitizeGamingText(video)).toBe("Text after video.");
		expect(
			sanitizeGamingText(
				'[img]{STEAM_CLAN_IMAGE}/1/a.png[/img]\n\n[img src="{STEAM_CLAN_IMAGE}/2/b.jpg"][/img]',
			),
		).toBe("");
		expect(
			sanitizeGamingText(
				'[img src="https://clan.fastly.steamstatic.com/3/c.png"\nNext paragraph.',
			),
		).toBe("Next paragraph.");
	});

	it("extracts only verified Steam-CDN note images", () => {
		const raw = [
			"[img]{STEAM_CLAN_IMAGE}/3703047/a.png[/img]",
			'[img src="{STEAM_CLAN_IMAGE}/3703047/b.png"][/img]',
			"[img]\nhttps://clan.fastly.steamstatic.com/images/3381077/c.png\n[/img]",
			'[img src"',
			"{STEAM_CLAN_IMAGE}/3703047/d.png",
			"]",
			'<img src="https://evil.test/e.png">',
			"[img]{STEAM_CLAN_IMAGE}/3703047/a.png[/img]",
			"[img]https://clan.fastly.steamstatic.com/images/3381077/f.jpg[/img]",
			"[img]http://clan.fastly.steamstatic.com/images/3381077/g.png[/img]",
		].join("\n");
		const images = extractGamingImages(raw);
		expect(images).toEqual([
			"https://clan.fastly.steamstatic.com/images/3703047/a.png",
			"https://clan.fastly.steamstatic.com/images/3703047/b.png",
			"https://clan.fastly.steamstatic.com/images/3381077/c.png",
			"https://clan.fastly.steamstatic.com/images/3703047/d.png",
			"https://clan.fastly.steamstatic.com/images/3381077/f.jpg",
		]);
		expect(images.some((url) => url.includes("evil.test"))).toBe(false);
		expect(images.some((url) => url.startsWith("http://"))).toBe(false);
	});

	it("bounds extracted note images", () => {
		const raw = Array.from(
			{ length: 12 },
			(_, index) => `[img]{STEAM_CLAN_IMAGE}/1/${index}.png[/img]`,
		).join("");
		expect(extractGamingImages(raw)).toHaveLength(8);
	});

	it("records each image position in the sanitized note text", () => {
		const raw =
			"[p]Intro line[/p][img]{STEAM_CLAN_IMAGE}/1/a.png[/img]" +
			"[p]Middle words[/p]" +
			'<img src="https://clan.fastly.steamstatic.com/images/1/b.png">' +
			"[p]Tail words[/p]";
		const note = sanitizeGamingNote(raw);
		expect(note.text).toContain("Intro line");
		expect(note.text).not.toContain("a.png");
		expect(note.images).toHaveLength(2);
		expect(note.images[0]).toMatchObject({
			url: "https://clan.fastly.steamstatic.com/images/1/a.png",
		});
		expect(note.images[0]?.offset).toBeGreaterThan(0);
		expect(note.images[1]?.offset).toBeGreaterThan(note.images[0]!.offset!);
		// Every offset sits on a paragraph boundary and the stored text is a
		// fixed point, so offsets cannot drift on the next engine start.
		for (const image of note.images) {
			expect(note.text[image.offset!]).toBe("\n");
		}
		expect(sanitizeGamingText(note.text)).toBe(note.text);
	});

	it("snaps an unsafe stored offset back to a paragraph boundary", () => {
		const text = "First line.\n\nIt's almost impossible.";
		const badOffset = text.indexOf("almost") + 1;
		const [image] = alignNoteImages(text, [
			{
				url: "https://clan.fastly.steamstatic.com/images/1/a.png",
				offset: badOffset,
			},
		]);
		expect(text[image!.offset!]).toBe("\n");
		expect(image?.offset).toBeGreaterThanOrEqual(text.indexOf("\n\n"));
		expect(image?.offset).toBeLessThan(text.indexOf("It's"));
	});

	it("moves a stale space boundary back to the paragraph gap", () => {
		const text = "First line.\n\nIt's almost impossible.";
		const spaceOffset = text.indexOf("impossible") - 1;
		const [image] = alignNoteImages(text, [
			{
				url: "https://clan.fastly.steamstatic.com/images/1/a.png",
				offset: spaceOffset,
			},
		]);
		expect(text[image!.offset!]).toBe("\n");
		expect(image!.offset).toBeLessThan(text.indexOf("It's"));
	});

	it("validates Steam-CDN image URLs and ignores other hosts", () => {
		expect(
			isSteamImageUrl("https://clan.fastly.steamstatic.com/images/1/a.png"),
		).toBe(true);
		expect(isSteamImageUrl("https://evil.test/a.png")).toBe(false);
		expect(isSteamImageUrl("http://clan.fastly.steamstatic.com/a.png")).toBe(
			false,
		);
	});

	it("caps note text and titles, and decodes entities", () => {
		expect(decodeGamingEntities("&lt;b&gt; &amp; &#39;")).toBe("<b> & '");
		expect(sanitizeGamingText("x".repeat(9_000)).length).toBe(8_001);
		expect(sanitizeGamingTitle("a\nb")).toBe("a b");
		expect(sanitizeGamingTitle("t".repeat(400)).length).toBe(301);
		expect(sanitizeGamingText(null)).toBe("");
	});

	it("renders Steam's list/paragraph syntax as clean bullets and headers", () => {
		// Verbatim shape of a live CS2 update (escaped headers, [p] inside [*]).
		const raw =
			"[p]\\[ MAPS ][/p][p]Cobblestone[/p]" +
			"[list][*][p]Fixed a spot in princess tower where the bomb could be thrown out of reach[/p][/*]" +
			"[*][p]Fixed some bad wall bang locations[/p][/*]" +
			"[*][p]Fixed various gaps in the world[/p][/*][/list]" +
			"[p]\\[ MISC ][/p]" +
			"[list][*][p]Various stability improvements[/p][/*][/list]";
		const text = sanitizeGamingText(raw);
		expect(text).not.toContain("[/*]");
		expect(text).not.toContain("[p]");
		expect(text).not.toContain("[/p]");
		expect(text).not.toContain("[*]");
		expect(text).toContain("MAPS");
		expect(text).toContain("Cobblestone");
		expect(text).toContain("MISC");
		// One bullet per item, on its own line, text on the same line.
		expect(text).toContain(
			"• Fixed a spot in princess tower where the bomb could be thrown out of reach",
		);
		expect(text).toMatch(
			/• Fixed some bad wall bang locations\n• Fixed various gaps in the world/,
		);
		expect(text).toContain("• Various stability improvements");
	});

	it("handles the loose [list] / [*] item variant", () => {
		const raw =
			"[ SINGAPORE 2026 MAJOR ][list]\n" +
			"[*] The PGL Singapore 2026 Major Hub is now available.\n" +
			"[*] Purchase a Viewer Pass.[/list]\n" +
			"[ MUSIC ][list][*] Added 8 new music kits.[/list]";
		const text = sanitizeGamingText(raw);
		expect(text).toContain("SINGAPORE 2026 MAJOR");
		expect(text).toContain(
			"• The PGL Singapore 2026 Major Hub is now available.",
		);
		expect(text).toContain("• Purchase a Viewer Pass.");
		expect(text).toContain("• Added 8 new music kits.");
		expect(text).not.toContain("[list]");
		expect(text).not.toContain("[*]");
	});

	it("re-sanitizes notes cached with older markup", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			h.db.service.rawDb
				.prepare("UPDATE gaming_notes SET content_text = ? WHERE id = ?")
				.run(
					"[p]Heading[/p][img]{STEAM_CLAN_IMAGE}/3703047/a.png[/img][list][*][p]Item one[/p][/*][/list]",
					"steam:gid-1",
				);
			h.service.onModuleInit();
			const result = await h.service.notes("730");
			const text = result.notes[0]?.contentText ?? "";
			expect(text).toContain("• Item one");
			expect(text).not.toContain("[/*]");
			expect(text).not.toContain("[/p]");
			expect(text).not.toMatch(/STEAM_CLAN_IMAGE/i);
			expect(text).not.toContain("[img");
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — note images", () => {
	const IMAGE_A = "https://clan.fastly.steamstatic.com/images/1/a.png";
	const IMAGE_B = "https://clan.fastly.steamstatic.com/images/1/b.png";

	it("persists positioned images and exposes them in the DTO", async () => {
		const h = makeHarness();
		try {
			h.provider.notes = [
				{
					...note(),
					images: [
						{ url: IMAGE_A, offset: 0 },
						{ url: IMAGE_B, offset: null },
					],
				},
			];
			await h.service.follow({ appId: "730" });
			const result = await h.service.notes("730");
			expect(result.notes[0]?.images).toEqual([
				{ url: IMAGE_A, offset: 0 },
				{ url: IMAGE_B, offset: null },
			]);
			// The text cache stays clean; images live in their own field.
			expect(result.notes[0]?.contentText).toContain("Fixed a ledge");
			expect(result.notes[0]?.contentText).not.toContain("a.png");
		} finally {
			h.db.close();
		}
	});

	it("saves only an image that belongs to a cached note, idempotently", async () => {
		const h = makeHarness();
		try {
			h.provider.notes = [{ ...note(), images: [{ url: IMAGE_A, offset: 3 }] }];
			await h.service.follow({ appId: "730" });

			const saved = await h.service.saveNoteImage({
				noteId: "steam:gid-1",
				url: IMAGE_A,
			});
			expect(saved).toMatchObject({
				appId: "730",
				noteId: "steam:gid-1",
				gameTitle: "Counter-Strike 2",
				noteTitle: "Counter-Strike 2 Update",
				sourceUrl: IMAGE_A,
				contentType: "image/png",
			});
			expect(saved.fileUrl).toMatch(/^\/gaming\/images\/.+\/file$/);
			const file = await h.service.savedImageFile(saved.id);
			expect(file).not.toBeNull();
			expect(existsSync(file!.path)).toBe(true);

			// Saving the same image again is a no-op, not a duplicate.
			const again = await h.service.saveNoteImage({
				noteId: "steam:gid-1",
				url: IMAGE_A,
			});
			expect(again.id).toBe(saved.id);
			expect(await h.service.listSavedImages()).toHaveLength(1);

			// A URL that is not part of the note is refused (never a fetcher).
			await expect(
				h.service.saveNoteImage({
					noteId: "steam:gid-1",
					url: "https://clan.fastly.steamstatic.com/images/1/other.png",
				}),
			).rejects.toBeInstanceOf(BadRequestException);
			await expect(
				h.service.saveNoteImage({
					noteId: "steam:gid-1",
					url: "https://evil.test/a.png",
				}),
			).rejects.toBeInstanceOf(BadRequestException);

			expect(await h.service.deleteSavedImage(saved.id)).toEqual({
				removed: true,
			});
			expect(await h.service.listSavedImages()).toHaveLength(0);
			expect(await h.service.savedImageFile(saved.id)).toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("auto-saves refreshed images only when the setting is on", async () => {
		const off = makeHarness();
		try {
			off.provider.notes = [
				{ ...note(), images: [{ url: IMAGE_A, offset: 0 }] },
			];
			await off.service.follow({ appId: "730" });
			expect(await off.service.listSavedImages()).toHaveLength(0);
		} finally {
			off.db.close();
		}

		const on = makeHarness({ settings: { "gaming.saveNoteImages": true } });
		try {
			on.provider.notes = [
				{ ...note(), images: [{ url: IMAGE_B, offset: 0 }] },
			];
			await on.service.follow({ appId: "730" });
			let saved = await on.service.listSavedImages();
			for (let i = 0; i < 50 && saved.length === 0; i += 1) {
				await new Promise((resolve) => setTimeout(resolve, 10));
				saved = await on.service.listSavedImages();
			}
			expect(saved).toHaveLength(1);
			expect(saved[0]?.sourceUrl).toBe(IMAGE_B);
		} finally {
			on.db.close();
		}
	});

	it("repairs an image offset that would split a word on startup", async () => {
		const h = makeHarness();
		try {
			h.provider.notes = [
				{
					...note(),
					contentText: "First paragraph.\n\nFixed a ledge in Long A.",
					images: [{ url: IMAGE_A, offset: 0 }],
				},
			];
			await h.service.follow({ appId: "730" });
			const row = h.db.service.rawDb
				.prepare("SELECT content_text FROM gaming_notes WHERE id = ?")
				.get("steam:gid-1") as { content_text: string };
			// An older build could store an offset a few characters into the
			// following word; boot must snap it back to the paragraph gap.
			const badOffset = row.content_text.indexOf("ledge") + 2;
			h.db.service.rawDb
				.prepare("UPDATE gaming_notes SET images = ? WHERE id = ?")
				.run(
					JSON.stringify([{ url: IMAGE_A, offset: badOffset }]),
					"steam:gid-1",
				);
			h.service.onModuleInit();
			const stored = h.db.service.rawDb
				.prepare("SELECT images FROM gaming_notes WHERE id = ?")
				.get("steam:gid-1") as { images: string };
			const [image] = JSON.parse(stored.images) as Array<{
				url: string;
				offset: number | null;
			}>;
			expect(image?.url).toBe(IMAGE_A);
			expect(image?.offset).not.toBeNull();
			expect(/\s/.test(row.content_text[image!.offset!] ?? "")).toBe(true);
			const result = await h.service.notes("730");
			expect(result.notes[0]?.images[0]?.offset).toBe(image?.offset);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — artwork cache", () => {
	it("caches a validated image locally and serves its file", async () => {
		const h = makeHarness();
		try {
			const game = await h.service.follow({ appId: "730" });
			expect(game.artworkCached).toBe(true);
			expect(game.artworkUrl).toMatch(/^\/gaming\/artwork\/730\?v=\d+$/);
			const file = await h.service.artworkFile("730");
			expect(file).not.toBeNull();
			expect(existsSync(file!.path)).toBe(true);
			expect(h.fetchCalls).toHaveLength(1);
			expect(h.service.cacheStats().artworkFiles).toBe(1);
		} finally {
			h.db.close();
		}
	});

	it("refuses non-Steam hosts, non-images, and oversized payloads", async () => {
		const evilProvider = new StubProvider();
		evilProvider.artworkUrlsFor = () => ["https://evil.example/logo.png"];
		const evil = makeHarness({ provider: evilProvider });
		try {
			const game = await evil.service.follow({ appId: "730" });
			expect(game.artworkCached).toBe(false);
			expect(evil.fetchCalls).toHaveLength(0);
		} finally {
			evil.db.close();
		}

		const html = makeHarness({
			artworkResponse: () =>
				new Response("<html></html>", {
					status: 200,
					headers: { "content-type": "image/png" },
				}),
		});
		try {
			const game = await html.service.follow({ appId: "730" });
			expect(game.artworkCached).toBe(false);
		} finally {
			html.db.close();
		}

		const big = makeHarness({
			artworkResponse: () =>
				new Response(new Uint8Array(2 * 1024 * 1024 + 1), {
					status: 200,
					headers: { "content-type": "image/png" },
				}),
		});
		try {
			const game = await big.service.follow({ appId: "730" });
			expect(game.artworkCached).toBe(false);
		} finally {
			big.db.close();
		}
	});

	it("refreshes expired artwork instead of serving it forever", async () => {
		let seed = 1;
		const h = makeHarness({ artworkResponse: () => pngResponse(seed) });
		try {
			await h.service.follow({ appId: "730" });
			const first = await h.service.artworkFile("730");
			expect(first).not.toBeNull();
			// Expire the row, then let a forced refresh replace the file.
			h.db.service.rawDb
				.prepare("UPDATE gaming_artwork SET expires_at = ? WHERE app_id = ?")
				.run(Date.now() - 1_000, "730");
			seed = 2;
			await h.service.refreshGame("730", { force: true });
			const second = await h.service.artworkFile("730");
			expect(second).not.toBeNull();
			expect(second!.path).not.toBe(first!.path);
			expect(h.fetchCalls).toHaveLength(2);
		} finally {
			h.db.close();
		}
	});

	it("detects image formats from magic bytes and rejects SVG/text", () => {
		expect(
			detectImageExtension(
				new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
			),
		).toBe("jpg");
		expect(detectImageExtension(pngBytes())).toBe("png");
		expect(
			detectImageExtension(
				new Uint8Array([
					0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
				]),
			),
		).toBe("webp");
		expect(
			detectImageExtension(new TextEncoder().encode("<svg>...</svg>")),
		).toBeNull();
	});
});

describe("gaming — offline, expiry and failures", () => {
	it("returns cached notes when Steam is unreachable and marks them stale", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			// Simulate a Steam outage: the news endpoint returns null.
			h.provider.notes = null;
			const result = await h.service.notes("730", {
				refresh: true,
				force: true,
			});
			expect(result.notes).toHaveLength(1);
			expect(result.error).toBeTruthy();
			expect(result.stale).toBe(true);
		} finally {
			h.db.close();
		}
	});

	it("applies retention and the per-game note cap", async () => {
		const provider = new StubProvider();
		provider.notes = Array.from({ length: 6 }, (_, i) =>
			note({
				providerItemId: `gid-${i}`,
				title: `Note ${i}`,
				publishedAt: Date.UTC(2026, 0, i + 1),
			}),
		);
		const h = makeHarness({
			provider,
			settings: { "gaming.maxNotesPerGame": 3, "gaming.retentionDays": 30 },
		});
		try {
			await h.service.follow({ appId: "730" });
			const result = await h.service.notes("730");
			expect(result.notes).toHaveLength(3);
			expect(result.notes[0]?.title).toBe("Note 5");

			// An old fetch falls outside retention and is pruned.
			h.db.service.rawDb
				.prepare("UPDATE gaming_notes SET fetched_at = ? WHERE id = ?")
				.run(Date.now() - 90 * 86_400_000, "steam:gid-5");
			h.service.prune();
			const after = await h.service.notes("730");
			expect(after.notes).toHaveLength(2);
		} finally {
			h.db.close();
		}
	});

	it("backs off after a failed provider call instead of hammering Steam", async () => {
		const provider = new StubProvider();
		provider.getNotes = async () => {
			provider.calls.notes += 1;
			throw new Error("boom");
		};
		const h = makeHarness({ provider });
		try {
			await h.service.follow({ appId: "730" });
			expect(provider.calls.notes).toBe(1);
			// The failed request set a backoff; a forced refresh must not call
			// the provider again, and cached data still renders.
			await h.service.refreshGame("730", { force: true });
			expect(provider.calls.notes).toBe(1);
			const result = await h.service.notes("730");
			expect(result.error).toBeTruthy();
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — search modes", () => {
	it("returns Wikidata title matches by default", async () => {
		const h = makeHarness();
		try {
			const result = await h.service.search("counter");
			expect(result.mode).toBe("wikidata");
			expect(result.results[0]?.appId).toBe("730");
			expect(result.results[0]?.entityId).toBe("Q111165107");
			expect(h.discovery.calls.search).toBe(1);
		} finally {
			h.db.close();
		}
	});

	it("reports an unreachable discovery source instead of a false empty", async () => {
		const discovery = new StubDiscovery();
		discovery.fail = true;
		const h = makeHarness({ discovery });
		try {
			const result = await h.service.search("counter");
			expect(result).toMatchObject({
				mode: "wikidata",
				results: [],
				unavailable: true,
			});
		} finally {
			h.db.close();
		}
	});

	it("switches to manual mode when title search is off", async () => {
		const h = makeHarness({ settings: { "gaming.titleSearch": false } });
		try {
			const result = await h.service.search("counter");
			expect(result).toEqual({ mode: "manual", results: [] });
			expect(h.discovery.calls.search).toBe(0);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — optional local Steam mode", () => {
	it("checks presence only before opt-in", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			const status = await h.service.status();
			expect(status.mode).toBe("public");
			expect(status.steam).toMatchObject({
				detected: true,
				optedIn: false,
				apps: 0,
				libraries: 0,
				scannedAt: null,
			});
			expect(h.discovery.calls.search).toBe(0);
		} finally {
			h.db.close();
		}
	});

	it("exposes the last-used local account only after opt-in and only when authorized", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		writeLoginUsers(root, [
			{
				steamId64: "76561198000000001",
				personaName: "Older Account",
				timestamp: 1_700_000_000,
			},
			{
				steamId64: "76561198000000002",
				personaName: "Current  Account",
				mostRecent: true,
				timestamp: 1_700_000_050,
			},
		]);
		const h = makeHarness({ steamRoots: [root] });
		try {
			// Public mode and unauthenticated callers never receive an account.
			const beforeOptIn = await h.service.status();
			expect(beforeOptIn.steam.account).toBeNull();
			const unauthorized = await h.service.status(false);
			expect(unauthorized.steam).toMatchObject({
				detected: false,
				account: null,
			});

			await h.service.enableSteamMode();
			const afterOptIn = await h.service.status();
			expect(afterOptIn.steam.account).toEqual({
				steamId64: "76561198000000002",
				personaName: "Current Account",
			});
			expect((await h.service.steamStatus()).account?.steamId64).toBe(
				"76561198000000002",
			);
		} finally {
			h.db.close();
		}
	});

	it("omits the account when Steam has no readable signed-in user", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			expect((await h.service.status()).steam.account).toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("refuses opt-in when Steam is not installed", async () => {
		const h = makeHarness({ steamRoots: [join(tmpdir(), "no-steam-here")] });
		try {
			await expect(h.service.enableSteamMode()).rejects.toMatchObject({
				response: { code: "STEAM_NOT_FOUND" },
			});
		} finally {
			h.db.close();
		}
	});

	it("scans multiple libraries, dedupes, and imports without any network", async () => {
		const root = makeSteamRoot();
		const second = makeSteamRoot();
		writeLibraryFolders(root, [root, second]);
		writeManifest(root, "730", "Counter-Strike 2");
		writeManifest(root, "570", "Dota 2");
		writeManifest(second, "730", "CS2 duplicate");
		writeManifest(second, "440", "Team Fortress 2");

		const h = makeHarness({ steamRoots: [root] });
		try {
			const enabled = await h.service.enableSteamMode();
			expect(enabled).toMatchObject({
				mode: "local",
				optedIn: true,
				detected: true,
				libraries: 2,
				apps: 3,
			});
			const library = await h.service.localLibrary();
			expect(library.map((a) => a.name)).toEqual([
				"Counter-Strike 2",
				"Dota 2",
				"Team Fortress 2",
			]);
			expect(library.every((a) => a.imported === false)).toBe(true);

			const result = await h.service.importLocal(["730", "570", "999", "730"]);
			expect(result).toEqual({
				imported: 2,
				skipped: 0,
				invalid: ["999"],
			});
			const games = await h.service.listGames();
			expect(games).toHaveLength(2);
			expect(games.find((g) => g.appId === "730")?.title).toBe(
				"Counter-Strike 2",
			);
			// Local results are installed, never an ownership claim.
			expect(games.every((g) => g.installed === true)).toBe(true);
			// No discovery, notes, or artwork requests happened during import.
			expect(h.discovery.calls.search).toBe(0);
			expect(h.discovery.calls.appId).toBe(0);
			expect(h.provider.calls.notes).toBe(0);
			expect(h.fetchCalls).toHaveLength(0);
			expect(games.every((g) => g.artworkUrl === null)).toBe(true);
		} finally {
			h.db.close();
		}
	});

	it("searches the local library locally (case-insensitive + fuzzy)", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		writeManifest(root, "570", "Dota 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			expect(
				(await h.service.searchLocal("COUNTER")).map((a) => a.appId),
			).toEqual(["730"]);
			expect((await h.service.searchLocal("dta")).map((a) => a.appId)).toEqual([
				"570",
			]);
			const api = await h.service.search("counter");
			expect(api).toEqual({ mode: "local", results: [] });
			expect(h.discovery.calls.search).toBe(0);
		} finally {
			h.db.close();
		}
	});

	it("never refreshes notes in the background while local mode is on", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			await h.service.importLocal(["730"]);
			const result = await h.service.refreshAll(false);
			expect(result.skipped).toBe(true);
			expect(h.provider.calls.notes).toBe(0);
			// An explicit click may still fetch notes (online).
			expect(await h.service.refreshGame("730", { force: true })).toBe(true);
			expect(h.provider.calls.notes).toBe(1);
		} finally {
			h.db.close();
		}
	});

	it("reproduces a Muse Dash local import with no artwork and no network", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "774171", "Muse Dash");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			const result = await h.service.importLocal(["774171"]);
			expect(result.imported).toBe(1);
			const game = (await h.service.listGames())[0];
			expect(game).toMatchObject({
				appId: "774171",
				title: "Muse Dash",
				artworkUrl: null,
				artworkCached: false,
			});
			// Local import is offline: no CDN request, no silent artwork fetch.
			expect(h.fetchCalls).toHaveLength(0);
		} finally {
			h.db.close();
		}
	});

	it("reuses trusted same-AppID cached artwork for a local import", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "774171", "Muse Dash");
		const h = makeHarness({ steamRoots: [root] });
		try {
			// A trusted same-AppID artwork file already cached on this device.
			const artDir = join(h.db.dir, "gaming", "artwork");
			mkdirSync(artDir, { recursive: true });
			const fileName = "774171-fixture.png";
			const bytes = pngBytes(3);
			writeFileSync(join(artDir, fileName), bytes);
			const now = Date.now();
			h.db.service.rawDb
				.prepare(
					`INSERT INTO gaming_artwork
					 (app_id, source_url, file_name, content_type, bytes, fetched_at, expires_at)
					 VALUES (?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					"774171",
					ARTWORK,
					fileName,
					"image/png",
					bytes.byteLength,
					now,
					now + 86_400_000,
				);

			await h.service.enableSteamMode();
			const result = await h.service.importLocal(["774171"]);
			expect(result.imported).toBe(1);
			// No network on import: the existing cache is reused.
			expect(h.fetchCalls).toHaveLength(0);
			const game = (await h.service.listGames())[0];
			expect(game.artworkCached).toBe(true);
			expect(game.artworkUrl).toMatch(/^\/gaming\/artwork\/774171\?v=\d+$/);
			// Protected local cached artwork: only the authorized desktop gets it.
			expect(await h.service.artworkFile("774171", false)).toBeNull();
			expect(await h.service.artworkFile("774171", true)).not.toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("fetches artwork only on explicit request and survives a restart", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "774171", "Muse Dash");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			await h.service.importLocal(["774171"]);
			expect(h.fetchCalls).toHaveLength(0);

			const fetched = await h.service.refreshArtwork("774171");
			expect(fetched.artworkCached).toBe(true);
			expect(h.fetchCalls).toHaveLength(1);

			// Restart: a new service on the same data dir/DB still serves the file.
			const restarted = reopenHarness(h, { steamRoots: [root] });
			try {
				const game = (await restarted.service.listGames())[0];
				expect(game.artworkCached).toBe(true);
				expect(game.artworkUrl).toMatch(/^\/gaming\/artwork\/774171\?v=\d+$/);
				expect(
					await restarted.service.artworkFile("774171", true),
				).not.toBeNull();
				expect(restarted.fetchCalls).toHaveLength(0);
			} finally {
				restarted.db.close();
			}
		} finally {
			h.db.close();
		}
	});

	it("reports a failed explicit artwork fetch without inventing an image", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "774171", "Muse Dash");
		const h = makeHarness({
			steamRoots: [root],
			artworkResponse: () => new Response("down", { status: 503 }),
		});
		try {
			await h.service.enableSteamMode();
			await h.service.importLocal(["774171"]);
			await expect(h.service.refreshArtwork("774171")).rejects.toMatchObject({
				response: { code: "GAMING_ARTWORK_UNAVAILABLE" },
			});
			const game = (await h.service.listGames())[0];
			expect(game.artworkCached).toBe(false);
			expect(game.artworkUrl).toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("follows a non-installed Steam Store result while local mode is on", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			const game = await h.service.follow({
				source: "store",
				appId: "999",
				title: "Store Game",
			});
			expect(game.title).toBe("Store Game");
			expect(game.appId).toBe("999");
			expect(game.installed).toBeNull();
			// Store follow must not trigger local scans or Wikidata lookups.
			expect(h.discovery.calls.appId).toBe(0);
			expect(h.discovery.calls.search).toBe(0);
			expect(await h.service.listGames()).toHaveLength(1);
		} finally {
			h.db.close();
		}
	});

	it("refuses non-library AppIDs and discovery entities in local mode", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			const local = await h.service.follow({ appId: "730" });
			expect(local.title).toBe("Counter-Strike 2");
			expect(local.installed).toBe(true);
			expect(h.discovery.calls.search).toBe(0);
			expect(h.discovery.calls.appId).toBe(0);
			await expect(h.service.follow({ appId: "999" })).rejects.toMatchObject({
				response: { code: "GAMING_NOT_IN_LOCAL_LIBRARY" },
			});
			await expect(
				h.service.follow({ entityId: "Q111165107" }),
			).rejects.toMatchObject({
				response: { code: "GAMING_LOCAL_ONLY" },
			});
		} finally {
			h.db.close();
		}
	});

	it("preserves notes/artwork of an already-followed game on import", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			const before = await h.service.follow({ appId: "730" });
			expect(before.noteCount).toBe(1);
			expect(before.artworkCached).toBe(true);
			expect(before.installed).toBeNull();

			await h.service.enableSteamMode();
			const result = await h.service.importLocal(["730"]);
			expect(result).toEqual({
				imported: 0,
				skipped: 1,
				invalid: [],
			});
			const after = (await h.service.listGames())[0];
			expect(after?.noteCount).toBe(1);
			expect(after?.artworkCached).toBe(true);
		} finally {
			h.db.close();
		}
	});

	it("disconnects explicitly and restores Public mode without deleting data", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.enableSteamMode();
			await h.service.importLocal(["730"]);
			const publicStatus = await h.service.disableSteamMode();
			expect(publicStatus).toMatchObject({
				mode: "public",
				optedIn: false,
			});
			// Followed games survive the switch.
			expect(await h.service.listGames()).toHaveLength(1);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — trusted-desktop privacy boundary", () => {
	it("hides local rows and private reads from unauthenticated callers", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			// Public game with notes/artwork, then a local-provenance game.
			await h.service.follow({ appId: "570" });
			const local = await h.service.follow({ appId: "730" });
			expect(local.artworkCached).toBe(true);
			h.db.service.rawDb
				.prepare("UPDATE gaming_games SET source = 'local' WHERE app_id = ?")
				.run("730");
			await h.service.enableSteamMode();

			const authGames = await h.service.listGames(true);
			expect(authGames.map((g) => g.appId).sort()).toEqual(["570", "730"]);
			expect(authGames.find((g) => g.appId === "730")?.installed).toBe(true);

			const publicGames = await h.service.listGames(false);
			expect(publicGames.map((g) => g.appId)).toEqual(["570"]);
			expect(publicGames[0]?.installed ?? null).toBeNull();

			await expect(h.service.notes("730", {}, false)).rejects.toBeInstanceOf(
				NotFoundException,
			);
			await expect(
				h.service.follow({ appId: "730" }, false),
			).rejects.toBeInstanceOf(NotFoundException);
			await expect(h.service.unfollow("730", false)).rejects.toBeInstanceOf(
				NotFoundException,
			);
			await expect(h.service.artworkFile("730", false)).resolves.toBeNull();
			expect(await h.service.artworkFile("730", true)).not.toBeNull();

			// Public routes still work for the public game.
			const publicNotes = await h.service.notes("570", {}, false);
			expect(publicNotes.notes).toHaveLength(1);
			expect(await h.service.artworkFile("570", false)).not.toBeNull();
		} finally {
			h.db.close();
		}
	});

	it("redacts status and ignores local mode for unauthenticated search", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.follow({ appId: "730" });
			await h.service.enableSteamMode();
			const authorized = await h.service.status(true);
			expect(authorized.mode).toBe("local");
			expect(authorized.steam.detected).toBe(true);

			const publicStatus = await h.service.status(false);
			expect(publicStatus.mode).toBe("public");
			expect(publicStatus.steam).toMatchObject({
				detected: false,
				optedIn: false,
				apps: 0,
				libraries: 0,
				scannedAt: null,
			});
			expect(publicStatus.cache).toEqual({
				games: 0,
				notes: 0,
				artworkFiles: 0,
				artworkBytes: 0,
			});
			expect(publicStatus.lastRefreshAt).toBeNull();
			expect(publicStatus.nextRefreshAt).toBeNull();

			const localSearch = await h.service.search("counter", true);
			expect(localSearch).toEqual({ mode: "local", results: [] });
			const before = h.discovery.calls.search;
			const publicSearch = await h.service.search("counter", false);
			expect(publicSearch.mode).toBe("wikidata");
			expect(publicSearch.results[0]?.appId).toBe("730");
			expect(h.discovery.calls.search).toBe(before + 1);
		} finally {
			h.db.close();
		}
	});

	it("keeps private local rows out of unauthenticated background refresh", async () => {
		const root = makeSteamRoot();
		writeManifest(root, "730", "Counter-Strike 2");
		const h = makeHarness({ steamRoots: [root] });
		try {
			await h.service.follow({ appId: "730" });
			h.db.service.rawDb
				.prepare("UPDATE gaming_games SET source = 'local' WHERE app_id = ?")
				.run("730");
			await h.service.enableSteamMode();
			h.provider.calls.notes = 0;
			const result = await h.service.refreshAll(true, false);
			expect(result.refreshed).toBe(0);
			expect(h.provider.calls.notes).toBe(0);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — plugin toggle", () => {
	it("ships a trusted bundled System Plugin, default ON", () => {
		const manifest = ADAPTER_MANIFESTS.find((m) => m.id === "gaming");
		expect(manifest).toBeDefined();
		expect(manifest?.kind).toBe("ui");
		expect(manifest?.core).toBe(true);
		expect(manifest?.enabledByDefault).toBe(true);
		expect(manifest?.locked).toBeFalsy();
	});

	it("refuses data routes and stops refreshes while disabled, keeping cache", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			const before = h.service.cacheStats();
			expect(before.games).toBe(1);
			h.gate.enabled = false;

			await expect(h.service.listGames()).rejects.toBeInstanceOf(
				ConflictException,
			);
			expect(await h.service.status()).toMatchObject({
				enabled: false,
				searchMode: "manual",
			});
			const skipped = await h.service.refreshAll(false);
			expect(skipped.skipped).toBe(true);
			// Cached data survives an opt-out; only "Clear cache" removes it.
			expect(h.service.cacheStats()).toEqual(before);
		} finally {
			h.db.close();
		}
	});

	it("clear cache removes notes and artwork but keeps followed games", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			const stats = await h.service.clearCache();
			expect(stats.games).toBe(1);
			expect(stats.notes).toBe(0);
			expect(stats.artworkFiles).toBe(0);
			expect(await h.service.listGames()).toHaveLength(1);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — explicit data removal (v1.8.5)", () => {
	function seedUserData(h: Harness): void {
		h.db.service.rawDb
			.prepare(
				`INSERT INTO gaming_intelligence
				   (id, provider, provider_app_id, game_title, kind, language,
				    input_hash, latest_note_id, latest_published_at, payload)
				 VALUES ('hist-1', 'steam', '730', 'Counter-Strike 2', 'brief', 'en',
				         'hash-1', 'note-1', 1, '{}')`,
			)
			.run();
		h.db.service.rawDb
			.prepare(
				`INSERT INTO gaming_saved_images
				   (id, app_id, note_id, game_title, note_title, note_url,
				    source_url, file_name, content_type, bytes)
				 VALUES ('img-1', '730', 'note-1', 'Counter-Strike 2', 'Patch',
				         'https://store.steampowered.com/news/app/730/view/1',
				         'https://cdn.cloudflare.steamstatic.com/a.jpg', 'a.jpg',
				         'image/jpeg', 10)`,
			)
			.run();
		h.db.service.rawDb
			.prepare(
				`INSERT INTO gaming_owned_cache (steam_id, games, game_count)
				 VALUES ('76561198000000000', '[]', 0)`,
			)
			.run();
		h.db.service.rawDb
			.prepare(
				`INSERT INTO gaming_app_details (app_id, payload, fetched_at)
				 VALUES ('730', '{"name":"Counter-Strike 2"}', 1)`,
			)
			.run();
	}

	function count(h: Harness, table: string): number {
		return (
			h.db.service.rawDb
				.prepare(`SELECT COUNT(*) AS c FROM ${table}`)
				.get() as { c: number }
		).c;
	}

	it("removes one category without touching the others", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			seedUserData(h);

			const removed = await h.service.deleteData("history");
			expect(removed.removed.history).toBe(1);
			expect(count(h, "gaming_intelligence")).toBe(0);
			expect(count(h, "gaming_games")).toBe(1);
			expect(count(h, "gaming_saved_images")).toBe(1);
		} finally {
			h.db.close();
		}
	});

	it("delete-all clears every Gaming data class", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			seedUserData(h);

			const removed = await h.service.deleteData("all");
			expect(removed.removed).toMatchObject({
				games: 1,
				notes: 1,
				artwork: 1,
				images: 1,
				history: 1,
				owned: 1,
			});
			for (const table of [
				"gaming_games",
				"gaming_notes",
				"gaming_artwork",
				"gaming_saved_images",
				"gaming_intelligence",
				"gaming_owned_cache",
				"gaming_app_details",
			]) {
				expect(count(h, table)).toBe(0);
			}
		} finally {
			h.db.close();
		}
	});

	it("serves a validated note image for download and rejects other hosts", async () => {
		const h = makeHarness();
		try {
			const image = await h.service.noteImageBytes(
				"https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
			);
			expect(image.ext).toBe("png");
			expect(image.contentType).toBe("image/png");
			expect(image.bytes.byteLength).toBeGreaterThan(0);
			await expect(
				h.service.noteImageBytes("https://evil.example/image.jpg"),
			).rejects.toBeInstanceOf(BadRequestException);
		} finally {
			h.db.close();
		}
	});

	it("unfollow-all keeps user-kept images and history", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			seedUserData(h);

			expect(await h.service.unfollowAll()).toEqual({ removed: 1 });
			expect(count(h, "gaming_games")).toBe(0);
			expect(count(h, "gaming_notes")).toBe(0);
			expect(count(h, "gaming_saved_images")).toBe(1);
			expect(count(h, "gaming_intelligence")).toBe(1);
		} finally {
			h.db.close();
		}
	});
});

describe("gaming — favorites", () => {
	it("pins and unpins a followed game and persists the pin", async () => {
		const h = makeHarness();
		try {
			await h.service.follow({ appId: "730" });
			expect((await h.service.listGames())[0]?.favorite).toBe(false);

			const pinned = await h.service.setFavorite("730", true);
			expect(pinned.favorite).toBe(true);
			expect((await h.service.listGames())[0]?.favorite).toBe(true);

			const unpinned = await h.service.setFavorite("730", false);
			expect(unpinned.favorite).toBe(false);
			expect((await h.service.listGames())[0]?.favorite).toBe(false);
		} finally {
			h.db.close();
		}
	});

	it("refuses to favorite a game that is not followed", async () => {
		const h = makeHarness();
		try {
			await expect(h.service.setFavorite("999", true)).rejects.toBeInstanceOf(
				NotFoundException,
			);
		} finally {
			h.db.close();
		}
	});
});
