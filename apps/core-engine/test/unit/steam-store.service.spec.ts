import { createTestDb } from "../helpers/db.js";
import { SteamStoreService } from "../../src/modules/gaming/steam-store.service.js";

/**
 * Steam Store search + GetOwnedGames (v1.8.4), fully synthetic. No real store,
 * key, SteamID, or network access.
 */

const SEARCH_HTML = `
<div id="search_resultsRows">
  <a href="https://store.steampowered.com/app/400/Portal/?snr=x" data-ds-appid="400" class="search_result_row">
    <div class="search_capsule"><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/400/capsule.jpg"></div>
    <div class="responsive_search_name_combined"><div class="search_name ellipsis"><span class="title">Portal</span></div></div>
  </a>
  <a href="https://store.steampowered.com/app/620/Portal_2/" data-ds-appid="620" class="search_result_row">
    <div class="search_capsule"><img src="https://evil.example/portal2.jpg"></div>
    <div class="responsive_search_name_combined"><div class="search_name ellipsis"><span class="title">Portal 2</span></div></div>
  </a>
  <a href="https://store.steampowered.com/app/400/Portal/" data-ds-appid="400" class="search_result_row">
    <div class="search_capsule"><img src="https://shared.fastly.steamstatic.com/steam/apps/400/capsule2.jpg"></div>
    <div class="responsive_search_name_combined"><div class="search_name ellipsis"><span class="title">Portal duplicate</span></div></div>
  </a>
</div>`;

const APP_HTML = `
<html><head>
<meta property="og:title" content="Portal on Steam">
<meta property="og:image" content="https://shared.fastly.steamstatic.com/steam/apps/400/header.jpg">
<title>Portal on Steam</title>
</head></html>`;

function fetchStub(handler: (url: URL) => Response): {
	fetchImpl: typeof fetch;
	calls: URL[];
} {
	const calls: URL[] = [];
	const fetchImpl = (async (input: RequestInfo | URL) => {
		const url = new URL(String(input));
		calls.push(url);
		return handler(url);
	}) as typeof fetch;
	return { fetchImpl, calls };
}

describe("Steam store search", () => {
	it("parses store results, dedupes AppIDs, and allowlists images", async () => {
		const { fetchImpl, calls } = fetchStub(
			() => new Response(SEARCH_HTML, { status: 200 }),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const result = await service.search("portal");
		expect(result.source).toBe("steam-store");
		expect(result.unavailable).toBe(false);
		expect(result.results.map((r) => r.appId)).toEqual(["400", "620"]);
		expect(result.results[0]?.title).toBe("Portal");
		expect(result.results[0]?.imageUrl).toContain("steamstatic.com");
		expect(result.results[1]?.imageUrl).toBeNull();
		expect(result.attribution).toContain("Valve");
		expect(calls[0]?.hostname).toBe("store.steampowered.com");

		// Cached query — no second store request.
		await service.search("PORTAL");
		expect(calls).toHaveLength(1);
	});

	it("resolves an AppID or Steam URL to a single store result", async () => {
		const { fetchImpl } = fetchStub(
			() => new Response(APP_HTML, { status: 200 }),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const byId = await service.search("400");
		expect(byId.results[0]).toMatchObject({
			appId: "400",
			title: "Portal",
			source: "steam-store",
		});
		const byUrl = await service.search(
			"https://store.steampowered.com/app/400/Portal/",
		);
		expect(byUrl.results[0]?.appId).toBe("400");
	});

	it("reads Steam metadata independent of attribute order and ignores unrelated tags", async () => {
		const html = `
<meta property="og:description" content="Unrelated">
<meta content='Portal on Steam' name='og:title'>
<meta content="https://shared.fastly.steamstatic.com/steam/apps/400/header.jpg" property="og:image">
<title>Fallback title</title>`;
		const { fetchImpl } = fetchStub(() => new Response(html, { status: 200 }));
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		expect((await service.search("400")).results[0]).toMatchObject({
			title: "Portal",
			imageUrl:
				"https://shared.fastly.steamstatic.com/steam/apps/400/header.jpg",
		});
	});

	it("labels an unavailable store clearly and keeps an AppID fallback", async () => {
		const { fetchImpl } = fetchStub(
			() => new Response("down", { status: 503 }),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const search = await service.search("portal");
		expect(search).toMatchObject({ unavailable: true, results: [] });
		const app = await service.search("730");
		expect(app.unavailable).toBe(false);
		expect(app.results[0]).toMatchObject({
			appId: "730",
			title: "Steam app 730",
			source: "manual",
		});
	});

	it("only accepts https Steam CDN images", async () => {
		const html = SEARCH_HTML.replace(
			"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/400/capsule.jpg",
			"http://shared.fastly.steamstatic.com/steam/apps/400/capsule.jpg",
		);
		const { fetchImpl } = fetchStub(() => new Response(html, { status: 200 }));
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const result = await service.search("portal");
		expect(result.results[0]?.imageUrl).toBeNull();
	});
});

describe("Steam app details (v1.8.5)", () => {
	const DETAILS = {
		"400": {
			success: true,
			data: {
				type: "game",
				name: "Portal",
				short_description: "A puzzle game.",
				detailed_description: "<p>Think with <b>portals</b>.</p>",
				developers: ["Valve"],
				publishers: ["Valve"],
				genres: [{ id: "1", description: "Action" }],
				categories: [{ id: "2", description: "Single-player" }],
				release_date: { coming_soon: false, date: "10 Oct, 2007" },
				platforms: { windows: true, mac: false, linux: true },
				price_overview: {
					currency: "USD",
					initial: 999,
					final: 499,
					discount_percent: 50,
					final_formatted: "$4.99",
				},
				is_free: false,
				metacritic: {
					score: 90,
					url: "https://www.metacritic.com/game/portal",
				},
				recommendations: { total: 123456 },
				website: "https://www.valvesoftware.com",
				supported_languages: "English, <strong>French</strong>",
				header_image:
					"https://shared.fastly.steamstatic.com/steam/apps/400/header.jpg",
				screenshots: [
					{ path_full: "https://shared.fastly.steamstatic.com/a.jpg" },
					{ path_full: "https://evil.example/b.jpg" },
				],
				movies: [],
			},
		},
	};

	it("normalizes Steam's payload and drops disallowed image hosts", async () => {
		const { fetchImpl, calls } = fetchStub(
			() => new Response(JSON.stringify(DETAILS), { status: 200 }),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const details = await service.appDetails("400");
		expect(details).not.toBeNull();
		expect(details?.name).toBe("Portal");
		expect(details?.genres).toEqual(["Action"]);
		expect(details?.platforms).toMatchObject({
			windows: true,
			mac: false,
			linux: true,
		});
		expect(details?.price?.formatted).toBe("$4.99");
		expect(details?.detailedDescription).toMatch(/Think with portals\s*\./);
		expect(details?.detailedDescription).not.toContain("<b>");
		expect(details?.screenshots).toHaveLength(1);
		expect(details?.screenshots[0]).toContain("steamstatic.com");
		expect(calls[0]?.pathname).toBe("/api/appdetails");

		// Cached for the same AppID.
		await service.appDetails("400");
		expect(calls).toHaveLength(1);
	});

	it("splits comma-joined developer and publisher labels", async () => {
		const payload = JSON.parse(JSON.stringify(DETAILS)) as {
			"400": { data: { developers: string[]; publishers: string[] } };
		};
		payload["400"].data.developers = ["2K, Firaxis Games"];
		payload["400"].data.publishers = ["2K, Aspyr (Mac), Aspyr (Linux)"];
		const { fetchImpl } = fetchStub(
			() => new Response(JSON.stringify(payload), { status: 200 }),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const details = await service.appDetails("400");
		expect(details?.developers).toEqual(["2K", "Firaxis Games"]);
		expect(details?.publishers).toEqual(["2K", "Aspyr (Mac)", "Aspyr (Linux)"]);
	});

	it("returns null for a missing or unsuccessful app", async () => {
		const { fetchImpl } = fetchStub(
			() =>
				new Response(JSON.stringify({ "400": { success: false } }), {
					status: 200,
				}),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		expect(await service.appDetails("400")).toBeNull();
		expect(await service.appDetails("not-an-app")).toBeNull();
	});
});

describe("Steam GetOwnedGames", () => {
	it("returns validated AppIDs and membership—not purchase—semantics", async () => {
		const { fetchImpl, calls } = fetchStub(
			() =>
				new Response(
					JSON.stringify({
						response: {
							game_count: 4,
							games: [
								{ appid: 730, name: "Counter-Strike 2", playtime_forever: 120 },
								{ appid: "570", name: "Dota 2" },
								{ appid: 730, name: "Duplicate" },
								{ appid: 0, name: "Invalid" },
							],
						},
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				),
		);
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		const result = await service.ownedGames({
			apiKey: "synthetic-key",
			steamId: "76561198000000000",
		});
		expect(result.appIds).toEqual(["730"]);
		expect(result.games).toEqual([
			{
				appId: "730",
				name: "Counter-Strike 2",
				playtimeForever: 120,
			},
		]);
		expect(result.count).toBe(4);
		expect(result.source).toBe("steam-web-api");
		expect(result.note).toContain("does not prove a purchase");
		expect(calls[0]?.hostname).toBe("api.steampowered.com");
		expect(calls[0]?.searchParams.get("key")).toBe("synthetic-key");
		expect(calls[0]?.searchParams.get("include_appinfo")).toBe("1");
	});

	it("validates input and maps rejection without leaking the key", async () => {
		const { fetchImpl } = fetchStub(() => new Response("", { status: 403 }));
		const service = new SteamStoreService(fetchImpl, Date.now, {
			minSpacingMs: 0,
		});
		await expect(
			service.ownedGames({ apiKey: "", steamId: "76561198000000000" }),
		).rejects.toThrow(/API key/);
		await expect(
			service.ownedGames({ apiKey: "synthetic-key", steamId: "123" }),
		).rejects.toThrow(/SteamID64/);
		await expect(
			service.ownedGames({
				apiKey: "synthetic-key",
				steamId: "76561198000000000",
			}),
		).rejects.toMatchObject({
			response: { code: "STEAM_OWNED_UNAUTHORIZED" },
		});
	});

	it("caches the account library, serves it without a key, and refreshes it", async () => {
		const db = createTestDb();
		try {
			let games = [{ appid: 730, name: "Counter-Strike 2" }];
			const calls: URL[] = [];
			const fetchImpl = (async (input: RequestInfo | URL) => {
				calls.push(new URL(String(input)));
				return new Response(
					JSON.stringify({
						response: { game_count: games.length, games },
					}),
					{ status: 200, headers: { "content-type": "application/json" } },
				);
			}) as typeof fetch;
			const service = new SteamStoreService(
				fetchImpl,
				Date.now,
				{ minSpacingMs: 0 },
				db.service,
			);
			const steamId = "76561198000000000";

			const fresh = await service.ownedGames({
				apiKey: "synthetic-key",
				steamId,
			});
			expect(fresh.fromCache).toBe(false);
			expect(fresh.appIds).toEqual(["730"]);
			expect(typeof fresh.fetchedAt).toBe("number");
			expect(calls).toHaveLength(1);

			// No key and no request: the cached list is enough.
			const cached = await service.cachedOwnedGames(steamId);
			expect(cached).toMatchObject({
				appIds: ["730"],
				count: 1,
				fromCache: true,
			});
			expect(calls).toHaveLength(1);

			// An explicit reload replaces the cache.
			games = [{ appid: 570, name: "Dota 2" }];
			const refreshed = await service.ownedGames({
				apiKey: "synthetic-key",
				steamId,
			});
			expect(refreshed.appIds).toEqual(["570"]);
			expect((await service.cachedOwnedGames(steamId))?.appIds).toEqual([
				"570",
			]);

			expect(await service.clearOwnedCache(steamId)).toEqual({
				removed: true,
			});
			expect(await service.cachedOwnedGames(steamId)).toBeNull();
			expect(await service.clearOwnedCache(steamId)).toEqual({
				removed: false,
			});
			expect(await service.cachedOwnedGames("123")).toBeNull();
		} finally {
			db.close();
		}
	});
});
