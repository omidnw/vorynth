import { createTestDb, type TestDb } from "../helpers/db.js";
import { eq } from "drizzle-orm";
import { sources } from "../../src/db/schema.js";
import { CrawlerService } from "../../src/modules/crawler/crawler.service.js";
import { SourcesService } from "../../src/modules/sources/sources.service.js";
import { ConnectorRegistryService } from "../../src/modules/connector-registry/connector-registry.service.js";
import type { SourceAdapter } from "../../src/modules/crawler/source-adapter.js";

/**
 * Crawler lifecycle bookkeeping (v1.8.3) — failure counting + auto-deprecation,
 * and the self-healing discovered/verified → active transition on success.
 * Uses a fake adapter against the throwaway DB harness; no network.
 */

/** An adapter whose fetch always throws — every collect counts as a failure. */
const failingAdapter: SourceAdapter = {
	name: "failing",
	validate: () => true,
	fetch: async () => {
		throw new Error("feed unreachable");
	},
	parse: () => {
		throw new Error("unused");
	},
};

/** An adapter whose fetch succeeds with no items. */
const okAdapter: SourceAdapter = {
	name: "ok",
	validate: () => true,
	fetch: async () => [],
	parse: () => {
		throw new Error("unused");
	},
};

function makeCrawler(db: TestDb): CrawlerService {
	return new CrawlerService(
		db.service,
		{ isEnabled: async () => true } as never,
		{ getEnabledListIds: async () => new Set<string>() } as never,
	);
}

function makeSources(db: TestDb, crawler: CrawlerService): SourcesService {
	return new SourcesService(
		db.service,
		{ adapterFor: () => "ok", validateConfig: () => null } as never,
		crawler as never,
		new ConnectorRegistryService(db.service),
	);
}

async function sourceRow(db: TestDb, id: string) {
	const [row] = await db.service.db
		.select()
		.from(sources)
		.where(eq(sources.id, id))
		.limit(1);
	return row!;
}

describe("Crawler — failure → deprecation (v1.8.3)", () => {
	let db: TestDb;
	let crawler: CrawlerService;

	beforeEach(() => {
		db = createTestDb();
		crawler = makeCrawler(db);
		crawler.register(failingAdapter);
		crawler.register(okAdapter);
	});

	afterEach(() => db.close());

	it("deprecates a source after the consecutive-failure threshold and skips it", async () => {
		const svc = makeSources(db, crawler);
		const created = await svc.create({
			name: "Broken",
			url: "https://example.com/feed.xml",
			type: "rss",
			category: "other",
		});
		await db.service.db
			.update(sources)
			.set({ adapter: "failing" })
			.where(eq(sources.id, created.id))
			.run();

		// Each failed collect counts; the 5th crosses the deprecation threshold.
		for (let i = 0; i < 5; i++) {
			await expect(crawler.collectSource(created.id)).rejects.toThrow(
				"feed unreachable",
			);
		}
		const row = await sourceRow(db, created.id);
		expect(row.status).toBe("deprecated");
		expect(row.consecutiveFailures).toBe(5);

		// Deprecated sources are dropped from collectAll (and collectSource skips).
		expect(await crawler.collectAll()).toHaveLength(0);
		await expect(crawler.collectSource(created.id)).resolves.toEqual([]);
	});

	it("self-heals a discovered source to active and resets failures on success", async () => {
		const svc = makeSources(db, crawler);
		const created = await svc.create({
			name: "Healthy",
			url: "https://example.com/feed.xml",
			type: "rss",
			category: "other",
		});
		// A discovered source with a stale failure count collects cleanly.
		await db.service.db
			.update(sources)
			.set({ adapter: "ok", consecutiveFailures: 3 })
			.where(eq(sources.id, created.id))
			.run();

		const stored = await crawler.collectSource(created.id);
		expect(stored).toEqual([]);

		const row = await sourceRow(db, created.id);
		expect(row.status).toBe("active");
		expect(row.consecutiveFailures).toBe(0);
		expect(row.lastCheckedAt).not.toBeNull();
	});
});
