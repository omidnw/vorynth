import {
	gamingTitleRank,
	normalizeGamingQuery,
	WikidataDiscovery,
} from "../../src/modules/gaming/wikidata.discovery.js";

/**
 * Wikidata discovery (v1.8.4) — the default title → Steam AppID path.
 *
 * Fixtures mirror real Wikidata shapes (verified against the live API):
 *   THE FINALS → Q113586393 → P1733 2073850
 *   Counter-Strike 2 → Q111165107 → P1733 730
 * A same-named DLC/episode/film/series has no P1733 or is not a video game and
 * must never be offered as the game. All network access is stubbed.
 */

type Handler = (url: URL, headers: Record<string, string>) => Response;

interface Call {
	action: string;
	ids: string | null;
	search: string | null;
	headers: Record<string, string>;
}

function makeDiscovery(
	handler: Handler,
	options: { now?: () => number; minSpacingMs?: number } = {},
): { discovery: WikidataDiscovery; calls: Call[] } {
	const calls: Call[] = [];
	const fetchImpl = (async (
		input: RequestInfo | URL,
		init?: RequestInit,
	): Promise<Response> => {
		const url = new URL(String(input));
		const headers = (init?.headers ?? {}) as Record<string, string>;
		calls.push({
			action: url.searchParams.get("action") ?? "",
			ids: url.searchParams.get("ids"),
			search: url.searchParams.get("srsearch"),
			headers,
		});
		return handler(url, headers);
	}) as typeof fetch;
	return {
		discovery: new WikidataDiscovery({ fetchImpl, ...options }),
		calls,
	};
}

function json(body: unknown): Response {
	return new Response(JSON.stringify(body), {
		status: 200,
		headers: { "content-type": "application/json" },
	});
}

const searchTheFinals = {
	search: [
		{
			id: "Q113586393",
			label: "The Finals",
			description: "2023 video game developed by Embark Studios",
		},
		{
			id: "Q108529063",
			label: "The Finals",
			description: "episode of New York Undercover",
		},
		{
			id: "Q125386655",
			label: "THE FINALS - Bank Rabbit Set",
			description: "downloadable content for the 2023 video game The Finals",
		},
	],
};

const entitiesTheFinals = {
	entities: {
		Q113586393: {
			id: "Q113586393",
			labels: { en: { value: "The Finals" } },
			descriptions: {
				en: { value: "2023 video game developed by Embark Studios" },
			},
			claims: {
				P1733: [{ mainsnak: { datavalue: { value: "2073850" } } }],
				P31: [{ mainsnak: { datavalue: { value: { id: "Q7889" } } } }],
				P123: [{ mainsnak: { datavalue: { value: { id: "Q110064872" } } } }],
				P178: [{ mainsnak: { datavalue: { value: { id: "Q110064872" } } } }],
			},
		},
		Q108529063: {
			id: "Q108529063",
			labels: { en: { value: "The Finals" } },
			descriptions: { en: { value: "episode of New York Undercover" } },
			claims: {
				P31: [{ mainsnak: { datavalue: { value: "Q5398426" } } }],
			},
		},
		Q125386655: {
			id: "Q125386655",
			labels: { en: { value: "THE FINALS - Bank Rabbit Set" } },
			descriptions: {
				en: {
					value: "downloadable content for the 2023 video game The Finals",
				},
			},
			claims: {
				P31: [{ mainsnak: { datavalue: { value: { id: "Q1066707" } } } }],
				P123: [{ mainsnak: { datavalue: { value: { id: "Q110064872" } } } }],
			},
		},
	},
};

const labelsEmbark = {
	entities: {
		Q110064872: {
			labels: { en: { value: "Embark Studios" } },
			descriptions: { en: { value: "Swedish video game developer" } },
		},
	},
};

const entitiesByAppId = {
	entities: {
		// Both CS:GO and CS2 claim AppID 730 — the newer item must win.
		Q842146: {
			id: "Q842146",
			labels: { en: { value: "Counter-Strike: Global Offensive" } },
			descriptions: { en: { value: "2012 first-person shooter" } },
			claims: {
				P1733: [
					{ mainsnak: { datavalue: { value: "730" } } },
					{ mainsnak: { datavalue: { value: "4465480" } } },
				],
				P31: [{ mainsnak: { datavalue: { value: { id: "Q7889" } } } }],
				P577: [
					{
						mainsnak: {
							datavalue: { value: { time: "+2012-08-21T00:00:00Z" } },
						},
					},
				],
			},
		},
		Q111165107: {
			id: "Q111165107",
			labels: { en: { value: "Counter-Strike 2" } },
			descriptions: { en: { value: "2023 video game" } },
			claims: {
				P1733: [{ mainsnak: { datavalue: { value: "730" } } }],
				P31: [{ mainsnak: { datavalue: { value: { id: "Q7889" } } } }],
				P123: [{ mainsnak: { datavalue: { value: { id: "Q193559" } } } }],
				P178: [{ mainsnak: { datavalue: { value: { id: "Q193559" } } } }],
				P577: [
					{
						mainsnak: {
							datavalue: { value: { time: "+2023-09-27T00:00:00Z" } },
						},
					},
				],
			},
		},
	},
};

const labelsValve = {
	entities: {
		Q193559: {
			labels: { en: { value: "Valve Corporation" } },
			descriptions: { en: { value: "American video game company" } },
		},
	},
};

const searchEldenRing = {
	search: [
		{
			id: "Q64826862",
			label: "Elden Ring",
			description: "2022 action role-playing video game",
		},
		{
			id: "Q134546417",
			label: "Elden Ring",
			description: "upcoming film directed by Alex Garland",
		},
		{
			id: "Q124706366",
			label: "Elden Ring",
			description: "video game series",
		},
		{
			id: "Q131435228",
			label: "Elden Ring Nightreign",
			description: "2025 video game",
		},
	],
};

const entitiesEldenRing = {
	entities: {
		Q64826862: {
			id: "Q64826862",
			labels: { en: { value: "Elden Ring" } },
			descriptions: { en: { value: "2022 action role-playing video game" } },
			claims: {
				P1733: [{ mainsnak: { datavalue: { value: "1245620" } } }],
				P31: [{ mainsnak: { datavalue: { value: "Q7889" } } }],
				P123: [{ mainsnak: { datavalue: { value: "Q1194689" } } }],
				P178: [{ mainsnak: { datavalue: { value: "Q2414469" } } }],
			},
		},
		Q134546417: {
			id: "Q134546417",
			labels: { en: { value: "Elden Ring" } },
			descriptions: { en: { value: "upcoming film directed by Alex Garland" } },
			claims: {
				P1733: [{ mainsnak: { datavalue: { value: "999999" } } }],
				P31: [{ mainsnak: { datavalue: { value: "Q18011172" } } }],
			},
		},
		Q124706366: {
			id: "Q124706366",
			labels: { en: { value: "Elden Ring" } },
			descriptions: { en: { value: "video game series" } },
			claims: {
				P31: [{ mainsnak: { datavalue: { value: "Q7058673" } } }],
			},
		},
		Q131435228: {
			id: "Q131435228",
			labels: { en: { value: "Elden Ring Nightreign" } },
			descriptions: { en: { value: "2025 video game" } },
			claims: {
				P1733: [{ mainsnak: { datavalue: { value: "2622380" } } }],
				P31: [{ mainsnak: { datavalue: { value: "Q7889" } } }],
			},
		},
	},
};

/** Dispatch by action + query, like the real API. */
function defaultHandler(url: URL): Response {
	const action = url.searchParams.get("action");
	if (action === "query") {
		const query = url.searchParams.get("srsearch") ?? "";
		if (query.includes("P1733=730")) {
			return json({
				query: {
					search: [{ title: "Q842146" }, { title: "Q111165107" }],
				},
			});
		}
		return json({ query: { search: [] } });
	}
	if (action === "wbsearchentities") {
		const term = (url.searchParams.get("search") ?? "").toLowerCase();
		if (term.includes("final")) return json(searchTheFinals);
		if (term.includes("elden")) return json(searchEldenRing);
		return json({ search: [] });
	}
	if (action === "wbgetentities") {
		const ids = url.searchParams.get("ids") ?? "";
		if (ids.includes("Q113586393")) return json(entitiesTheFinals);
		if (ids.includes("Q64826862")) return json(entitiesEldenRing);
		if (ids.includes("Q842146")) return json(entitiesByAppId);
		if (ids.includes("Q110064872")) return json(labelsEmbark);
		if (ids.includes("Q193559")) return json(labelsValve);
		return json({ entities: {} });
	}
	return json({});
}

describe("wikidata discovery — mapping", () => {
	it("maps THE FINALS to its Steam AppID 2073850 and drops the DLC/episode", async () => {
		const { discovery, calls } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		const results = await discovery.searchByTitle("THE FINALS");
		expect(results).toHaveLength(1);
		expect(results[0]).toMatchObject({
			provider: "steam",
			appId: "2073850",
			title: "The Finals",
			entityId: "Q113586393",
			publisher: "Embark Studios",
			developer: "Embark Studios",
		});
		expect(results[0]?.description).toContain("video game");
		expect(calls.map((c) => c.action)).toEqual([
			"wbsearchentities",
			"wbgetentities",
			"wbgetentities",
		]);
	});

	it("prefers the exact game over a film/series with the same title", async () => {
		const { discovery } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		const results = await discovery.searchByTitle("Elden Ring");
		expect(results.map((r) => r.appId)).toEqual(["1245620", "2622380"]);
		expect(results[0]?.title).toBe("Elden Ring");
		expect(results[0]?.appId).toBe("1245620");
	});

	it("identifies itself to Wikimedia on every request", async () => {
		const { discovery, calls } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		await discovery.searchByTitle("The Finals");
		expect(calls.length).toBeGreaterThan(0);
		for (const call of calls) {
			// The UA carries whatever version ships; assert its shape, not a
			// specific release (version bumps must not break this contract).
			expect(call.headers["user-agent"]).toMatch(/Vorynth\/\d+\.\d+\.\d+/);
			expect(call.headers["user-agent"]).toContain("github.com/omidnw/vorynth");
		}
	});

	it("verifies an entity for follow and rejects a non-game", async () => {
		const { discovery } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		const game = await discovery.getGame("Q113586393");
		expect(game).toMatchObject({
			entityId: "Q113586393",
			appId: "2073850",
			title: "The Finals",
			publisher: "Embark Studios",
		});
		expect(await discovery.getGame("Q125386655")).toBeNull();
		expect(await discovery.getGame("not-a-qid")).toBeNull();
	});

	it("resolves an AppID to its newest game and caches the answer", async () => {
		const { discovery, calls } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		const game = await discovery.getGameByAppId("730");
		expect(calls[0]).toMatchObject({
			action: "query",
			search: "haswbstatement:P1733=730",
		});
		expect(game).toMatchObject({
			entityId: "Q111165107",
			appId: "730",
			title: "Counter-Strike 2",
			publisher: "Valve Corporation",
		});
		const before = calls.length;
		expect((await discovery.getGameByAppId("730"))?.title).toBe(
			"Counter-Strike 2",
		);
		expect(calls.length).toBe(before); // cached
		expect(await discovery.getGameByAppId("not-an-id")).toBeNull();
	});
});

describe("wikidata discovery — cache, debounce and limits", () => {
	it("caches a query and coalesces concurrent identical searches", async () => {
		const { discovery, calls } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
		});
		const [a, b] = await Promise.all([
			discovery.searchByTitle("The Finals"),
			discovery.searchByTitle("the finals"),
		]);
		expect(a).toEqual(b);
		expect(calls).toHaveLength(3); // search + entities + publisher labels
		await discovery.searchByTitle("THE FINALS");
		expect(calls).toHaveLength(3); // served from cache
	});

	it("expires the cache after its TTL", async () => {
		let now = 1_000;
		const { discovery, calls } = makeDiscovery(defaultHandler, {
			minSpacingMs: 0,
			now: () => now,
		});
		await discovery.searchByTitle("The Finals");
		expect(calls).toHaveLength(3);
		now += 11 * 60 * 1000;
		await discovery.searchByTitle("The Finals");
		expect(calls).toHaveLength(6);
	});

	it("backs off on 429 and does not retry immediately", async () => {
		let hits = 0;
		const { discovery, calls } = makeDiscovery(
			() => {
				hits += 1;
				return new Response("", {
					status: 429,
					headers: { "retry-after": "60" },
				});
			},
			{ minSpacingMs: 0 },
		);
		await expect(discovery.searchByTitle("The Finals")).rejects.toThrow();
		expect(hits).toBe(1);
		await expect(discovery.searchByTitle("Elden Ring")).rejects.toThrow();
		expect(hits).toBe(1); // backed off — no second request
		expect(calls).toHaveLength(1);
	});
});

describe("wikidata discovery — helpers", () => {
	it("normalizes queries and ranks exact matches first", () => {
		expect(normalizeGamingQuery("  THE   FINALS! ")).toBe("the finals");
		expect(gamingTitleRank("The Finals", "the finals")).toBe(0);
		expect(gamingTitleRank("Elden Ring Nightreign", "elden ring")).toBe(1);
		expect(gamingTitleRank("Counter-Strike 2", "counter")).toBe(1);
		expect(gamingTitleRank("Unrelated", "elden ring")).toBe(4);
	});
});
