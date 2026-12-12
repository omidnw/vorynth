import { createTestDb, type TestDb } from "../helpers/db.js";
import {
	escapeLikePattern,
	GamingIntelligenceService,
	normalizeGameFilter,
} from "../../src/modules/gaming/gaming-intelligence.service.js";
import { parseGamingIntelligenceDraft } from "../../src/modules/gaming/gaming-intelligence.prompts.js";
import type { LlmService } from "../../src/modules/llm/llm.service.js";
import type { PluginsService } from "../../src/modules/plugins/plugins.service.js";

/**
 * Dedicated Gaming patch intelligence (v1.8.4). Offline fictional fixtures
 * only: a synthetic Steam library, synthetic "Muse Dash" patch notes, and a
 * stub LLM. No real account, key, Steam call or News data is touched.
 */

const ORIGINAL_DATA_DIR = process.env.VORYNTH_DATA_DIR;

const COMPARE_DRAFT = {
	headline: "The latest patch raises damage and shortens cooldown [1][2].",
	summary:
		"Damage rose from 20 to 24, and cooldown fell from 12s to 10s [1][2]. Ammo is unchanged at 30 [1].",
	points: [
		{ text: "Damage is higher in the latest patch [1][2].", evidence: "fact" },
		{
			text: "Faster cooldowns may reward aggressive play [1][2].",
			evidence: "inference",
		},
		{
			text: "The developers may want faster combat [1][2].",
			evidence: "design-intent",
		},
	],
	changes: [
		{
			metric: "Damage",
			before: "18",
			after: "24",
			unit: "damage",
			direction: "buff",
			evidence: "fact",
			text: "Damage changed from 18 to 24 [1][2].",
		},
		{
			metric: "Cooldown",
			before: "12",
			after: "10",
			unit: "s",
			direction: "buff",
			evidence: "fact",
			text: "Cooldown changed from 12s to 10s [1][2].",
		},
		{
			metric: "Ammo",
			before: "30",
			after: "30",
			unit: "",
			direction: "neutral",
			evidence: "fact",
			text: "Ammo stays at 30 [1][2].",
		},
		{
			metric: "Ambiguous",
			before: null,
			after: "24",
			unit: "damage",
			direction: "buff",
			evidence: "inference",
			text: "The new damage may matter [1].",
		},
		{
			metric: "Fabricated",
			before: "999",
			after: "1000",
			unit: "",
			direction: "buff",
			evidence: "fact",
			text: "Invented numbers [1].",
		},
		{
			metric: "BadCite",
			before: "20",
			after: "24",
			unit: "",
			direction: "buff",
			evidence: "fact",
			text: "Invented citation [9].",
		},
	],
	implications: [
		{
			text: "Builds that rely on sustained damage benefit [1][2].",
			evidence: "inference",
		},
	],
	fixes: [{ text: "An arcade-mode crash was fixed [1].", evidence: "fact" }],
	quotes: [
		{
			n: 1,
			quote: "Damage increased from 20 to 24.",
			context:
				"Muse Dash 3.2 notes. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.",
		},
		{
			n: 2,
			quote: "Damage was 18.",
			context: "Muse Dash 3.1 notes. Damage was 18. Cooldown was 12s.",
		},
	],
};

const BRIEF_DRAFT = {
	headline: "Damage and cooldown improved [1].",
	summary: "Damage is now 24 and cooldown is 10s [1].",
	points: [{ text: "Damage is 24 [1].", evidence: "fact" }],
	changes: [
		{
			metric: "Damage",
			before: "20",
			after: "24",
			unit: "damage",
			direction: "buff",
			evidence: "fact",
			text: "Damage is 24 [1].",
		},
		{
			metric: "Cooldown",
			before: "12",
			after: "10",
			unit: "s",
			direction: "buff",
			evidence: "fact",
			text: "Cooldown is 10s [1].",
		},
	],
	implications: [{ text: "Faster combat [1].", evidence: "inference" }],
	fixes: [{ text: "Crash fixed [1].", evidence: "fact" }],
	quotes: [
		{
			n: 1,
			quote: "Damage increased from 20 to 24.",
			context:
				"Muse Dash 3.2 notes. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.",
		},
	],
};

const OLDER_BASELINE_DRAFT = {
	headline: "Damage rose from 15 to 24 [1][2].",
	summary:
		"Damage rose from 15 to 24 and cooldown fell from 14s to 10s [1][2].",
	points: [{ text: "Damage is 24 [1].", evidence: "fact" }],
	changes: [
		{
			metric: "Damage",
			before: "15",
			after: "24",
			unit: "damage",
			direction: "buff",
			evidence: "fact",
			text: "Damage rose from 15 to 24 [1][2].",
		},
	],
	implications: [],
	fixes: [],
	quotes: [
		{
			n: 1,
			quote: "Damage increased from 20 to 24.",
			context:
				"Muse Dash 3.2 notes. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.",
		},
		{
			n: 2,
			quote: "Damage was 15.",
			context: "Muse Dash 3.0 notes. Damage was 15. Cooldown was 14s.",
		},
	],
};

const GOG_DRAFT = {
	headline: "GOG damage increased [1].",
	summary: "Damage rose from 5 to 6 [1].",
	points: [{ text: "Damage is 6 [1].", evidence: "fact" }],
	changes: [
		{
			metric: "Damage",
			before: "5",
			after: "6",
			unit: "damage",
			direction: "buff",
			evidence: "fact",
			text: "Damage rose from 5 to 6 [1].",
		},
	],
	implications: [],
	fixes: [],
	quotes: [
		{
			n: 1,
			quote: "Damage increased from 5 to 6.",
			context: "GOG patch notes. Damage increased from 5 to 6.",
		},
	],
};

interface GenerateInput {
	system: string;
	user: string;
	outputLanguage?: string;
}

class StubLlm {
	available = true;
	calls = 0;
	response = JSON.stringify(COMPARE_DRAFT);
	/** Sequential responses for retry tests; falls back to `response`. */
	responses: string[] = [];
	delay: Promise<void> | null = null;
	lastInput: GenerateInput | null = null;

	async isAvailable(): Promise<boolean> {
		return this.available;
	}

	async invokeWithBudget<T>(
		_operation: string,
		body: (provider: {
			generate: (input: GenerateInput) => Promise<T>;
		}) => Promise<T>,
	): Promise<{
		draft: T;
		usage: {
			promptTokens: number;
			completionTokens: number;
			totalTokens: number;
		};
	}> {
		this.calls += 1;
		if (this.delay) await this.delay;
		const next =
			this.responses.length > 0
				? (this.responses.shift() as string)
				: this.response;
		const result = await body({
			generate: async (input) => {
				this.lastInput = input;
				return next as unknown as T;
			},
		});
		return {
			draft: result,
			usage: { promptTokens: 10, completionTokens: 20, totalTokens: 30 },
		};
	}
}

function seedGame(
	db: TestDb,
	provider: string,
	appId: string,
	title: string,
): void {
	db.service.rawDb
		.prepare(
			`INSERT INTO gaming_games (id, provider, app_id, title, store_url, source)
			 VALUES (?, ?, ?, ?, ?, 'public')`,
		)
		.run(
			`${provider}:${appId}`,
			provider,
			appId,
			title,
			`https://store.steampowered.com/app/${appId}/`,
		);
}

function seedNote(
	db: TestDb,
	input: {
		id: string;
		provider?: string;
		appId?: string;
		title: string;
		url: string;
		publishedAt: number;
		contentText: string;
		sourceLabel?: string;
		kind?: "patch" | "announcement" | "external";
	},
): void {
	const provider = input.provider ?? "steam";
	db.service.rawDb
		.prepare(
			`INSERT INTO gaming_notes
			   (id, provider, app_id, provider_item_id, title, url, kind, tags,
			    published_at, content_text, source_label)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.run(
			input.id,
			provider,
			input.appId ?? "774171",
			input.id.split(":").pop() ?? input.id,
			input.title,
			input.url,
			input.kind ?? "patch",
			JSON.stringify(input.kind === "patch" ? ["patchnotes"] : []),
			input.publishedAt,
			input.contentText,
			input.sourceLabel ?? "Community Announcements",
		);
}

function seedSteam(db: TestDb, includeOlder = true): void {
	seedGame(db, "steam", "774171", "Muse Dash");
	seedNote(db, {
		id: "steam:gid-3",
		title: "Muse Dash 3.2",
		url: "https://store.steampowered.com/news/app/774171/view/3",
		publishedAt: Date.UTC(2026, 2, 1),
		contentText:
			"Muse Dash 3.2 notes. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s. Ammo stays 30. Fixed a crash in arcade mode.",
	});
	seedNote(db, {
		id: "steam:gid-2",
		title: "Muse Dash 3.1",
		url: "https://store.steampowered.com/news/app/774171/view/2",
		publishedAt: Date.UTC(2026, 1, 1),
		contentText:
			"Muse Dash 3.1 notes. Damage was 18. Cooldown was 12s. Ammo was 30. Arcade mode added.",
	});
	if (includeOlder) {
		seedNote(db, {
			id: "steam:gid-1",
			title: "Muse Dash 3.0",
			url: "https://store.steampowered.com/news/app/774171/view/1",
			publishedAt: Date.UTC(2026, 0, 1),
			contentText:
				"Muse Dash 3.0 notes. Damage was 15. Cooldown was 14s. Ammo was 30.",
		});
	}
}

function seedGog(db: TestDb): void {
	seedGame(db, "gog", "774171", "Muse Dash (GOG)");
	seedNote(db, {
		id: "gog:gid-1",
		provider: "gog",
		title: "GOG patch",
		url: "https://www.gog.com/game/muse_dash",
		publishedAt: Date.UTC(2026, 2, 2),
		contentText: "GOG patch notes. Damage increased from 5 to 6.",
		sourceLabel: "GOG",
	});
}

function makeService(db: TestDb, llm: StubLlm): GamingIntelligenceService {
	const plugins = {
		isEnabled: async (id: string) => id === "gaming",
	} as unknown as PluginsService;
	return new GamingIntelligenceService(
		db.service,
		llm as unknown as LlmService,
		plugins,
	);
}

let db: TestDb;
let llm: StubLlm;
let service: GamingIntelligenceService;

beforeEach(() => {
	db = createTestDb();
	process.env.VORYNTH_DATA_DIR = db.dir;
	seedSteam(db);
	llm = new StubLlm();
	service = makeService(db, llm);
});

afterEach(() => {
	db.close();
	if (ORIGINAL_DATA_DIR === undefined) delete process.env.VORYNTH_DATA_DIR;
	else process.env.VORYNTH_DATA_DIR = ORIGINAL_DATA_DIR;
});

describe("gaming intelligence — cited compare", () => {
	it("cites latest [1] and previous [2], validates values, and computes deltas", async () => {
		const record = await service.generate(
			"774171",
			{ kind: "compare" },
			"steam",
		);

		expect(record.kind).toBe("compare");
		expect(record.provider).toBe("steam");
		expect(record.providerAppId).toBe("774171");
		expect(record.sourcePlugin).toBe("gaming");
		expect(record.language).toBe("en");
		expect(record.tokensUsed).toBe(30);
		expect(record.payload.aiGenerated).toBe(true);
		expect(record.payload.comparison?.latestNoteId).toBe("steam:gid-3");
		expect(record.payload.comparison?.baselineNoteId).toBe("steam:gid-2");
		expect(record.payload.citations.map((c) => c.n)).toEqual([1, 2]);
		expect(record.payload.citations[0]?.role).toBe("latest");
		expect(record.payload.citations[1]?.role).toBe("baseline");
		expect(record.payload.citations[0]?.anchor).toMatchObject({
			quote: "Damage increased from 20 to 24.",
			occurrence: 0,
		});
		expect(record.payload.citations[1]?.anchor?.quote).toBe("Damage was 18.");
		expect(record.payload.citations[0]?.anchor?.before).toBeTruthy();
		expect(record.payload.citations[0]?.anchor?.after).toBeTruthy();
		expect(record.payload.sources.map((s) => s.role)).toEqual([
			"latest",
			"baseline",
		]);
		expect(
			record.payload.points.some((p) => p.evidence === "design-intent"),
		).toBe(true);

		const byMetric = new Map(
			record.payload.changes.map((change) => [change.metric, change]),
		);
		// Fabricated 999/1000 and the invalid [9] change never reach storage.
		expect(byMetric.has("Fabricated")).toBe(false);
		expect(byMetric.has("BadCite")).toBe(false);

		const damage = byMetric.get("Damage")!;
		expect(damage).toMatchObject({
			before: "18",
			after: "24",
			unit: "damage",
			delta: "+6",
			deltaPercent: 33.3,
		});
		const cooldown = byMetric.get("Cooldown")!;
		expect(cooldown).toMatchObject({
			before: "12",
			after: "10",
			unit: "s",
			delta: "-2",
			deltaPercent: -16.7,
		});
		const ammo = byMetric.get("Ammo")!;
		expect(ammo).toMatchObject({ delta: "0", deltaPercent: 0 });
		// A missing baseline value is never guessed into a delta.
		const ambiguous = byMetric.get("Ambiguous")!;
		expect(ambiguous.before).toBeNull();
		expect(ambiguous.delta).toBeNull();
		expect(ambiguous.deltaPercent).toBeNull();
	});
});

describe("gaming intelligence — citation anchors", () => {
	it("resolves a repeated excerpt to the occurrence selected by verified context", async () => {
		db.service.rawDb
			.prepare("UPDATE gaming_notes SET content_text = ? WHERE id = ?")
			.run(
				"Alpha. Damage increased from 20 to 24. Beta. Damage increased from 20 to 24.",
				"steam:gid-3",
			);
		llm.response = JSON.stringify({
			...BRIEF_DRAFT,
			quotes: [
				{
					n: 1,
					quote: "Damage increased from 20 to 24.",
					context: "Beta. Damage increased from 20 to 24.",
				},
			],
		});
		const record = await service.generate("774171", { kind: "brief" }, "steam");
		const anchor = record.payload.citations[0]?.anchor;
		expect(anchor?.quote).toBe("Damage increased from 20 to 24.");
		expect(anchor?.occurrence).toBe(1);
		expect(anchor?.before).toContain("Beta.");
	});

	it("keeps the citation but stores no anchor for an unverifiable quote", async () => {
		llm.response = JSON.stringify({
			...BRIEF_DRAFT,
			quotes: [
				{
					n: 1,
					quote: "Damage increased from 99 to 100.",
					context: "",
				},
			],
		});
		const record = await service.generate("774171", { kind: "brief" }, "steam");
		expect(record.payload.citations[0]?.anchor).toBeNull();
	});

	it("never attaches a baseline quote to the latest source", async () => {
		llm.response = JSON.stringify({
			...COMPARE_DRAFT,
			quotes: [
				{
					n: 1,
					quote: "Damage was 18.",
					context: "Muse Dash 3.1 notes. Damage was 18.",
				},
				{
					n: 2,
					quote: "Damage was 18.",
					context: "Muse Dash 3.1 notes. Damage was 18.",
				},
			],
		});
		const record = await service.generate(
			"774171",
			{ kind: "compare" },
			"steam",
		);
		expect(
			record.payload.citations.find((citation) => citation.n === 1)?.anchor,
		).toBeNull();
		expect(
			record.payload.citations.find((citation) => citation.n === 2)?.anchor
				?.quote,
		).toBe("Damage was 18.");
	});
});

describe("gaming intelligence — baseline selection", () => {
	it("rejects Compare with no earlier cached patch", async () => {
		const solo = createTestDb();
		try {
			process.env.VORYNTH_DATA_DIR = solo.dir;
			seedGame(solo, "steam", "774171", "Muse Dash");
			seedNote(solo, {
				id: "steam:gid-3",
				title: "Muse Dash 3.2",
				url: "https://store.steampowered.com/news/app/774171/view/3",
				publishedAt: Date.UTC(2026, 2, 1),
				contentText: "Damage increased from 20 to 24.",
			});
			const soloService = makeService(solo, llm);
			await expect(
				soloService.generate("774171", { kind: "compare" }, "steam"),
			).rejects.toMatchObject({
				response: { code: "GAMING_NO_EARLIER_PATCH" },
			});
		} finally {
			solo.close();
			process.env.VORYNTH_DATA_DIR = db.dir;
		}
	});

	it("rejects a baseline that is the latest note or not from this game", async () => {
		await expect(
			service.generate(
				"774171",
				{ kind: "compare", baselineNoteId: "steam:gid-3" },
				"steam",
			),
		).rejects.toMatchObject({
			response: { code: "GAMING_INVALID_BASELINE" },
		});
		await expect(
			service.generate(
				"774171",
				{ kind: "compare", baselineNoteId: "steam:not-here" },
				"steam",
			),
		).rejects.toMatchObject({
			response: { code: "GAMING_INVALID_BASELINE" },
		});
	});

	it("uses a selected earlier patch as the baseline", async () => {
		llm.response = JSON.stringify(OLDER_BASELINE_DRAFT);
		const record = await service.generate(
			"774171",
			{ kind: "compare", baselineNoteId: "steam:gid-1" },
			"steam",
		);
		expect(record.baseline?.id).toBe("steam:gid-1");
		expect(record.payload.comparison?.baselineNoteId).toBe("steam:gid-1");
		expect(record.payload.changes[0]).toMatchObject({
			metric: "Damage",
			before: "15",
			after: "24",
			delta: "+9",
			deltaPercent: 60,
		});
	});

	it("compares the two notes the reader picked, in either order", async () => {
		const record = await service.generate(
			"774171",
			{
				kind: "compare",
				latestNoteId: "steam:gid-2",
				baselineNoteId: "steam:gid-1",
			},
			"steam",
		);
		expect(record.payload.comparison).toMatchObject({
			latestNoteId: "steam:gid-2",
			baselineNoteId: "steam:gid-1",
		});
		expect(record.payload.sources.map((s) => s.id)).toEqual([
			"steam:gid-2",
			"steam:gid-1",
		]);
	});

	it("rejects a latest note that is not cached in the selected scope", async () => {
		await expect(
			service.generate(
				"774171",
				{ kind: "compare", latestNoteId: "steam:not-here" },
				"steam",
			),
		).rejects.toMatchObject({
			response: { code: "GAMING_INVALID_LATEST" },
		});
	});

	it("compares two announcements when the announcement scope is chosen", async () => {
		seedNote(db, {
			id: "steam:ann-2",
			title: "Muse Dash Season 5",
			url: "https://store.steampowered.com/news/app/774171/view/ann2",
			publishedAt: Date.UTC(2026, 3, 1),
			contentText: "Season 5 starts now. New songs added.",
			kind: "announcement",
		});
		seedNote(db, {
			id: "steam:ann-1",
			title: "Muse Dash Season 4",
			url: "https://store.steampowered.com/news/app/774171/view/ann1",
			publishedAt: Date.UTC(2026, 2, 15),
			contentText: "Season 4 started. Two songs added.",
			kind: "announcement",
		});

		const record = await service.generate(
			"774171",
			{ kind: "compare", noteKind: "announcement" },
			"steam",
		);
		expect(record.payload.scopeKind).toBe("announcement");
		expect(record.payload.comparison).toMatchObject({
			latestNoteId: "steam:ann-2",
			baselineNoteId: "steam:ann-1",
		});
		expect(record.payload.sources.map((source) => source.kind)).toEqual([
			"announcement",
			"announcement",
		]);
	});

	it("allows a mixed-type comparison in the all scope", async () => {
		seedNote(db, {
			id: "steam:ann-9",
			title: "Muse Dash Anniversary",
			url: "https://store.steampowered.com/news/app/774171/view/ann9",
			publishedAt: Date.UTC(2026, 3, 1),
			contentText: "The anniversary update is live.",
			kind: "announcement",
		});

		const record = await service.generate(
			"774171",
			{
				kind: "compare",
				noteKind: "all",
				latestNoteId: "steam:ann-9",
				baselineNoteId: "steam:gid-3",
			},
			"steam",
		);
		expect(record.payload.scopeKind).toBe("all");
		expect(record.payload.sources.map((source) => source.kind)).toEqual([
			"announcement",
			"patch",
		]);
	});
});

describe("gaming intelligence — caching, coalescing and history", () => {
	it("coalesces concurrent identical requests into one LLM call and one row", async () => {
		let release!: () => void;
		llm.delay = new Promise<void>((resolve) => {
			release = resolve;
		});
		const first = service.generate("774171", { kind: "brief" }, "steam");
		const second = service.generate("774171", { kind: "brief" }, "steam");
		release();
		const [a, b] = await Promise.all([first, second]);
		expect(a.id).toBe(b.id);
		expect(llm.calls).toBe(1);
		const list = await service.list();
		expect(list.items).toHaveLength(1);
	});

	it("returns the cached record on repeat even when the model is gone", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const first = await service.generate("774171", { kind: "brief" }, "steam");
		llm.available = false;
		const second = await service.generate("774171", { kind: "brief" }, "steam");
		expect(second.id).toBe(first.id);
		expect(llm.calls).toBe(1);
		expect((await service.list()).items).toHaveLength(1);
	});

	it("reports no model and no patch notes with useful codes", async () => {
		llm.available = false;
		await expect(
			service.generate("774171", { kind: "brief" }, "steam"),
		).rejects.toMatchObject({
			response: { code: "GAMING_LLM_UNAVAILABLE" },
		});

		llm.available = true;
		seedGame(db, "steam", "999", "No Notes Game");
		await expect(
			service.generate("999", { kind: "brief" }, "steam"),
		).rejects.toMatchObject({
			response: { code: "GAMING_NO_PATCH_NOTES" },
		});
	});
});

describe("gaming intelligence — identity and isolation", () => {
	it("keeps GOG and Steam records with the same numeric app id separate", async () => {
		seedGog(db);
		llm.response = JSON.stringify(GOG_DRAFT);
		const gog = await service.generate("774171", { kind: "brief" }, "gog");
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const steam = await service.generate("774171", { kind: "brief" }, "steam");

		expect(gog.provider).toBe("gog");
		expect(gog.latest.id).toBe("gog:gid-1");
		expect(steam.provider).toBe("steam");
		expect(steam.latest.id).toBe("steam:gid-3");
		expect(gog.inputHash).not.toBe(steam.inputHash);
		expect(gog.sourcePlugin).toBe("gaming");

		const list = await service.list();
		expect(list.items).toHaveLength(2);
		expect([...list.providers].sort()).toEqual(["gog", "steam"]);
	});

	it("never leaks News history into Gaming history", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const gaming = await service.generate("774171", { kind: "brief" }, "steam");
		db.service.rawDb
			.prepare(
				`INSERT INTO brief_history (id, period, result, title)
				 VALUES ('news-brief', 'today', '{}', 'News brief')`,
			)
			.run();
		db.service.rawDb
			.prepare(
				`INSERT INTO search_history (id, query, mode, result, title)
				 VALUES ('news-search', 'news', 'keyword', '{}', 'news')`,
			)
			.run();

		const list = await service.list();
		expect(list.items.map((item) => item.id)).toEqual([gaming.id]);
		expect(list.items.some((item) => item.gameTitle === "News brief")).toBe(
			false,
		);
		expect(
			(
				db.service.rawDb
					.prepare("SELECT COUNT(*) AS c FROM brief_history")
					.get() as { c: number }
			).c,
		).toBe(1);
		expect(
			(
				db.service.rawDb
					.prepare("SELECT COUNT(*) AS c FROM search_history")
					.get() as { c: number }
			).c,
		).toBe(1);
	});

	it("does not store invalid or evidence-free output", async () => {
		llm.response = "not json";
		await expect(
			service.generate("774171", { kind: "brief" }, "steam"),
		).rejects.toMatchObject({
			response: { code: "GAMING_INTELLIGENCE_INVALID" },
		});

		llm.response = JSON.stringify({
			headline: "Invented [9]",
			summary: "",
			points: [{ text: "Invented [9]", evidence: "fact" }],
			changes: [],
			implications: [],
			fixes: [],
		});
		await expect(
			service.generate("774171", { kind: "brief" }, "steam"),
		).rejects.toMatchObject({
			response: { code: "GAMING_INTELLIGENCE_NO_EVIDENCE" },
		});
		expect((await service.list()).items).toHaveLength(0);
	});
});

describe("gaming intelligence — language and untrusted prompt", () => {
	it("writes the configured AI language into the prompt and record", async () => {
		db.service.rawDb
			.prepare(
				"UPDATE user_profile SET preferred_intelligence_language = 'fa' WHERE id = 'default'",
			)
			.run();
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const record = await service.generate("774171", { kind: "brief" }, "steam");
		expect(record.language).toBe("fa");
		expect(llm.lastInput?.outputLanguage).toBe("fa");
		expect(llm.lastInput?.system).toContain("fa");
	});

	it("tells the model patch text is untrusted and values must not be invented", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		await service.generate("774171", { kind: "brief" }, "steam");
		const system = (llm.lastInput?.system ?? "").toLowerCase();
		expect(system).toContain("untrusted");
		expect(system).toContain("never invent");
		expect(system).toContain("baseline");
	});
});

describe("gaming intelligence — status and reads", () => {
	it("reports model availability and language", async () => {
		db.service.rawDb
			.prepare(
				"UPDATE user_profile SET preferred_intelligence_language = 'fa' WHERE id = 'default'",
			)
			.run();
		await expect(service.status()).resolves.toEqual({
			available: true,
			language: "fa",
		});
		llm.available = false;
		await expect(service.status()).resolves.toEqual({
			available: false,
			language: "fa",
		});
	});

	it("regenerates with a fresh model run and stores a new history entry", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const first = await service.generate("774171", { kind: "brief" }, "steam");
		const callsAfterFirst = llm.calls;

		// Without the flag the identical request reopens the stored record.
		const cached = await service.generate("774171", { kind: "brief" }, "steam");
		expect(cached.id).toBe(first.id);
		expect(llm.calls).toBe(callsAfterFirst);

		llm.response = JSON.stringify({
			...BRIEF_DRAFT,
			headline: "Regenerated headline [1].",
		});
		const regenerated = await service.generate(
			"774171",
			{ kind: "brief", regenerate: true },
			"steam",
		);
		expect(regenerated.id).not.toBe(first.id);
		expect(regenerated.payload.headline).toBe("Regenerated headline [1].");
		expect(llm.calls).toBeGreaterThan(callsAfterFirst);
		expect((await service.list({ kind: "brief" })).items).toHaveLength(2);
	});

	it("filters history by game, provider and kind", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		await service.generate("774171", { kind: "brief" }, "steam");
		llm.response = JSON.stringify(COMPARE_DRAFT);
		await service.generate("774171", { kind: "compare" }, "steam");

		expect((await service.list({ kind: "compare" })).items).toHaveLength(1);
		expect((await service.list({ game: "muse" })).items).toHaveLength(2);
		expect((await service.list({ provider: "steam" })).items).toHaveLength(2);
	});

	it("accepts AppID, provider and a pasted Steam URL in the game filter (v1.8.6)", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		await service.generate("774171", { kind: "brief" }, "steam");
		llm.response = JSON.stringify(COMPARE_DRAFT);
		await service.generate("774171", { kind: "compare" }, "steam");

		expect((await service.list({ game: "774171" })).items).toHaveLength(2);
		expect(
			(
				await service.list({
					game: "https://store.steampowered.com/app/774171/Muse_Dash/",
				})
			).items,
		).toHaveLength(2);
		expect(
			(await service.list({ game: "https://steamcommunity.com/app/774171" }))
				.items,
		).toHaveLength(2);
		expect((await service.list({ game: "steam" })).items).toHaveLength(2);
		// LIKE wildcards are literal, not "match everything".
		expect((await service.list({ game: "%" })).items).toHaveLength(0);
		expect((await service.list({ game: "_" })).items).toHaveLength(0);
	});

	it("normalizes a game filter term and escapes LIKE wildcards (v1.8.6)", () => {
		expect(
			normalizeGameFilter(
				"https://store.steampowered.com/app/774171/Muse_Dash/",
			),
		).toBe("774171");
		expect(normalizeGameFilter("https://steamcommunity.com/app/774171")).toBe(
			"774171",
		);
		expect(normalizeGameFilter("  Muse Dash  ")).toBe("Muse Dash");
		expect(normalizeGameFilter("774171")).toBe("774171");
		expect(escapeLikePattern("100%_done\\")).toBe("100\\%\\_done\\\\");
	});

	it("reopens a stored record by id and returns null for another plugin's id", async () => {
		llm.response = JSON.stringify(BRIEF_DRAFT);
		const record = await service.generate("774171", { kind: "brief" }, "steam");
		const reopened = await service.get(record.id);
		expect(reopened?.payload.headline).toBe(record.payload.headline);
		expect(reopened?.latest.id).toBe("steam:gid-3");
		expect(await service.get("news-brief")).toBeNull();
	});
});

describe("gaming intelligence — note-type scope (v1.8.5)", () => {
	it("scopes a Brief to the reader's active note filter", async () => {
		seedNote(db, {
			id: "steam:gid-ann",
			title: "Muse Dash anniversary",
			url: "https://store.steampowered.com/news/app/774171/view/9",
			publishedAt: Date.UTC(2026, 3, 1),
			contentText: "Muse Dash turns five. Damage increased from 20 to 24.",
			kind: "announcement",
		});
		seedNote(db, {
			id: "steam:gid-patch",
			title: "Muse Dash 3.2",
			url: "https://store.steampowered.com/news/app/774171/view/3",
			publishedAt: Date.UTC(2026, 2, 1),
			contentText: "Muse Dash 3.2 notes. Damage increased from 20 to 24.",
		});
		llm.response = JSON.stringify(BRIEF_DRAFT);

		const record = await service.generate(
			"774171",
			{ kind: "brief", noteKind: "announcement" },
			"steam",
		);
		expect(record.latest.id).toBe("steam:gid-ann");
		expect(record.payload.scopeKind).toBe("announcement");
		expect((await service.list({})).items[0]?.scopeKind).toBe("announcement");
	});

	it("tells the model which note type it is summarising", async () => {
		seedNote(db, {
			id: "steam:gid-patch",
			title: "Muse Dash 3.2",
			url: "https://store.steampowered.com/news/app/774171/view/3",
			publishedAt: Date.UTC(2026, 2, 1),
			contentText: "Muse Dash 3.2 notes. Damage increased from 20 to 24.",
		});
		llm.response = JSON.stringify(BRIEF_DRAFT);
		await service.generate(
			"774171",
			{ kind: "brief", noteKind: "patch" },
			"steam",
		);
		expect(llm.lastInput?.user).not.toContain("announcement");
		const scope = await service.generate(
			"774171",
			{ kind: "summary", noteKind: "all" },
			"steam",
		);
		expect(scope.payload.scopeKind).toBe("all");
	});
});

describe("gaming intelligence — truncated model output (v1.8.5)", () => {
	it("recovers every complete field from a cut-off JSON response", () => {
		const truncated = `{"headline":"Damage up [1]","summary":"Damage rose to 24 [1]","points":[{"text":"Cooldown fell [1]","evidence":"fact"}],"changes":[{"metric":"Damage","before":"20","after":"24","text":"Damage rose [1]`;
		const draft = parseGamingIntelligenceDraft(truncated);
		expect(draft).not.toBeNull();
		expect(draft?.headline).toBe("Damage up [1]");
		expect(Array.isArray(draft?.points)).toBe(true);
		expect((draft?.points as unknown[]).length).toBe(1);
		// The cut field is not invented: the partial change keeps only the
		// values that were fully present, and validation later drops it.
		const changes = draft?.changes as Array<Record<string, unknown>>;
		expect(changes[0]?.metric).toBe("Damage");
		expect(changes[0]?.text).toBeUndefined();
	});

	it("retries once with a compact prompt after an invalid response", async () => {
		seedNote(db, {
			id: "steam:gid-patch",
			title: "Muse Dash 3.2",
			url: "https://store.steampowered.com/news/app/774171/view/3",
			publishedAt: Date.UTC(2026, 2, 1),
			contentText: "Muse Dash 3.2 notes. Damage increased from 20 to 24.",
		});
		llm.responses = ["not json at all", JSON.stringify(BRIEF_DRAFT)];
		const record = await service.generate("774171", { kind: "brief" }, "steam");
		expect(llm.calls).toBe(2);
		expect(record.payload.scopeKind).toBe("all");
	});
});

describe("gaming intelligence — real progress stages (v1.8.6)", () => {
	it("emits preparing then asking stages with monotonic fractions", async () => {
		const events: Array<{
			stage: string;
			phase: "preparing" | "asking";
			fraction: number;
		}> = [];
		await service.generate("774171", { kind: "compare" }, "steam", (progress) =>
			events.push({ ...progress }),
		);

		expect(events.length).toBeGreaterThan(4);
		expect(events[0]?.phase).toBe("preparing");
		expect(events.some((event) => event.phase === "asking")).toBe(true);
		expect(
			events.find((event) => event.stage.includes("sending both patch notes")),
		).toBeDefined();
		expect(
			events.find((event) => event.stage.includes("checking the AI's answer")),
		).toBeDefined();
		expect(events.at(-1)?.stage).toBe("saving the analysis");

		for (const event of events) {
			expect(event.fraction).toBeGreaterThanOrEqual(0);
			expect(event.fraction).toBeLessThanOrEqual(1);
		}
		for (let index = 1; index < events.length; index += 1) {
			expect(events[index]?.fraction).toBeGreaterThanOrEqual(
				events[index - 1]?.fraction ?? 0,
			);
		}
	});

	it("marks a cache hit as a saved analysis and never asks the AI", async () => {
		await service.generate("774171", { kind: "compare" }, "steam");

		const stages: string[] = [];
		const phases: string[] = [];
		await service.generate(
			"774171",
			{ kind: "compare" },
			"steam",
			(progress) => {
				stages.push(progress.stage);
				phases.push(progress.phase);
			},
		);

		expect(stages.some((stage) => stage.includes("saved analysis"))).toBe(true);
		expect(phases).not.toContain("asking");
	});
});
