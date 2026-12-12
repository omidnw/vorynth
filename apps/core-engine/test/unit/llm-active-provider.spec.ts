import { ConfigService } from "@nestjs/config";
import { createTestDb, type TestDb } from "../helpers/db.js";
import { LlmService } from "../../src/modules/llm/llm.service.js";
import { CryptoService } from "../../src/modules/crypto/crypto.service.js";
import { RateLimiter } from "../../src/modules/llm/rate-limiter.js";
import { UsageService } from "../../src/modules/llm/usage.service.js";
import { HistoryService } from "../../src/modules/history/history.service.js";

/**
 * Active-provider resolution (v1.8.6).
 *
 * The engine has always resolved `engine.activeProviderId` first, but Settings
 * guessed the active row as "the first enabled provider". Clicking Set active
 * therefore changed the engine while leaving the wrong row highlighted. The
 * resolved row id is now exposed so the UI marks the truth.
 */
function makeLlm(tdb: TestDb): LlmService {
	const db = tdb.service;
	return new LlmService(
		new ConfigService({}),
		db,
		new CryptoService(),
		new RateLimiter(),
		new UsageService(db),
		new HistoryService(db),
	);
}

function seedProvider(
	tdb: TestDb,
	id: string,
	createdAt: number,
	apiKey: string,
): void {
	tdb.service.rawDb
		.prepare(
			`INSERT INTO llm_providers (id, kind, label, encrypted_api_key, created_at)
			 VALUES (?, 'gemini', ?, ?, ?)`,
		)
		.run(id, id, new CryptoService().encrypt(apiKey), createdAt);
}

describe("LlmService.activeProviderRowId (v1.8.6)", () => {
	let tdb: TestDb;
	let llm: LlmService;

	beforeEach(() => {
		tdb = createTestDb();
		llm = makeLlm(tdb);
		// Two usable providers; explicit timestamps make "newest" deterministic.
		seedProvider(tdb, "older", 1_000, "key-1");
		seedProvider(tdb, "newer", 2_000, "key-2");
	});

	afterEach(() => tdb.close());

	it("defaults to the newest enabled provider when no choice is stored", () => {
		expect(llm.activeProviderRowId).toBe("newer");
	});

	it("follows the explicitly selected provider", () => {
		llm.setActiveProviderId("older");
		expect(llm.activeProviderRowId).toBe("older");
	});

	it("falls back to the newest provider when the choice is cleared", () => {
		llm.setActiveProviderId("older");
		expect(llm.activeProviderRowId).toBe("older");
		llm.setActiveProviderId(null);
		expect(llm.activeProviderRowId).toBe("newer");
	});
});
