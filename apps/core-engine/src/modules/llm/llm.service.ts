import {
	BadRequestException,
	HttpException,
	Inject,
	Injectable,
	Logger,
	NotFoundException,
	type OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import { DatabaseService } from "../../db/database.service.js";
import {
	appSettings,
	llmProviders as llmProvidersTable,
} from "../../db/schema.js";
import { CryptoService } from "../crypto/crypto.service.js";
import { HistoryService } from "../history/history.service.js";
import type { LlmModelCatalog, LlmProviderUsage } from "@vorynth/types";
import type {
	AnalyzeInput,
	GenerateInput,
	InsightDraft,
	LlmProvider,
	LlmProviderKind,
	ProviderConstructorOpts,
} from "./llm-provider.js";
import { AnthropicProvider } from "./providers/anthropic-provider.js";
import {
	fallbackModels,
	opencodeFallbackModels,
} from "./providers/model-tags.js";
import { GeminiProvider } from "./providers/gemini-provider.js";
import { OllamaProvider } from "./providers/ollama-provider.js";
import { OpenAiProvider } from "./providers/openai-provider.js";
import {
	OpenCodeProvider,
	openCodePlan,
} from "./providers/opencode-provider.js";
import { RateLimiter } from "./rate-limiter.js";
import { UsageService } from "./usage.service.js";

/**
 * Result of a rate-limited analyze call. The draft is the structured insight;
 * the metadata is what we surface in the Settings usage panel.
 */
export interface AnalyzeResult {
	draft: InsightDraft;
	usage: {
		promptTokens: number;
		completionTokens: number;
		totalTokens: number;
		durationMs: number;
	};
}

/**
 * Resolves the active LLM provider (project-details.md §24).
 *
 * The active provider is the most recently inserted enabled row in
 * `llm_providers` whose API key (or baseUrl for Ollama) decrypts cleanly. As a
 * dev convenience, a provider can also come from env vars so the slice still
 * works without the Settings UI.
 *
 * Every `analyze` call goes through:
 *   1. The `RateLimiter` (default 5 req/min, overridable via
 *      VORYNTH_LLM_RPM) — so we never blow past a provider's RPM.
 *   2. The `UsageService` — tokens + duration recorded to `usage_events` and
 *      surfaced in Settings.
 */
/** Best-effort classification of a provider call failure into a UI code. */
function providerErrorCode(err: unknown): string | null {
	const e = err as {
		status?: number;
		statusCode?: number;
		response?: { status?: number };
		code?: string;
	};
	const message = err instanceof Error ? err.message : "";
	const status =
		e.status ??
		e.statusCode ??
		e.response?.status ??
		(firstStatusIn(message) || null);
	if (status === 401 || status === 403) return "LLM_AUTH_FAILED";
	if (status === 429) return "LLM_RATE_LIMITED";
	if (status === 503) return "LLM_OVERLOADED";
	if (status !== null && status >= 500) return "LLM_UNREACHABLE";
	if (
		typeof e.code === "string" &&
		/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|UND_ERR|CERT_HAS_EXPIRED|DEPTH_ZERO_SELF_SIGNED_CERT/.test(
			e.code,
		)
	) {
		return "LLM_UNREACHABLE";
	}
	// v1.8.5 — some SDKs wrap the HTTP status only in the message, and a
	// bounded call aborts with a plain Error. Classify both so the reader gets
	// "provider busy" / "took too long" instead of a generic failure.
	if (/timed out|did not answer within|aborted|abort error/i.test(message)) {
		return "LLM_TIMEOUT";
	}
	if (
		/high demand|overload|service unavailable|try again later/i.test(message)
	) {
		return "LLM_OVERLOADED";
	}
	if (/rate limit|quota exceeded|too many requests/i.test(message)) {
		return "LLM_RATE_LIMITED";
	}
	if (
		/api key not valid|invalid api key|authentication|unauthorized/i.test(
			message,
		)
	) {
		return "LLM_AUTH_FAILED";
	}
	return null;
}

/** First HTTP status mentioned in a provider error message (500–599). */
function firstStatusIn(message: string): number | null {
	const match = /\b([45]\d{2})\b/.exec(message);
	return match ? Number(match[1]) : null;
}

@Injectable()
export class LlmService implements OnModuleInit {
	private readonly logger = new Logger("Llm");
	private cached: { provider: LlmProvider; rowId: string } | null = null;
	private readonly modelCache = new Map<
		string,
		{ at: number; catalog: LlmModelCatalog }
	>();

	constructor(
		@Inject(ConfigService) private readonly config: ConfigService,
		@Inject(DatabaseService) private readonly db: DatabaseService,
		@Inject(CryptoService) private readonly crypto: CryptoService,
		@Inject(RateLimiter) private readonly limiter: RateLimiter,
		@Inject(UsageService) private readonly usage: UsageService,
		@Inject(HistoryService) private readonly history: HistoryService,
	) {}

	onModuleInit() {
		// Seed the mode setting on first-ever run so the very first load uses
		// the correct default (intelligence when a provider is configured).
		const existing = this.history.getSetting<string | null>(
			"engine.mode",
			null,
		);
		if (existing === null) {
			const mode = this.autoMode();
			this.logger.log(`seeding initial mode: ${mode}`);
			this.history.setSetting("engine.mode", mode);
		}

		const active = this.peekActive();
		const mode = this.getMode();
		if (active) {
			this.logger.log(
				`active provider on boot: ${active.kind} | mode: ${mode} | provider rows: ${this.countProviders()}`,
			);
		} else {
			this.logger.log(
				`no LLM provider configured — running in news mode (mode=${mode} | provider rows: ${this.countProviders()})`,
			);
		}
		this.logger.log(`rate limit: ${this.limiter.capacity} req/min`);
	}

	/**
	 * True when the engine is in intelligence mode AND a provider is configured
	 * (key decrypts successfully). Unlike v1.4.x, this does NOT call the live
	 * verify() endpoint — a stored key that decrypts is enough. The user
	 * explicitly controls the mode via the Settings UI.
	 *
	 * When mode is "news", isAvailable() returns false regardless of providers.
	 */
	async isAvailable(): Promise<boolean> {
		if (this.getMode() === "news") return false;
		const active = this.getActive();
		return active !== null;
	}

	get activeKind(): string {
		return this.getActive()?.kind ?? "none";
	}

	/**
	 * The `llm_providers.id` the engine actually resolved as active (v1.8.6).
	 * Null when no provider is usable, or when the active provider comes from
	 * the env-var fallback (`rowId: "env"`), which has no Settings row.
	 *
	 * Settings previously guessed "the first enabled provider", so clicking
	 * Set active changed the engine but left the wrong row highlighted.
	 */
	get activeProviderRowId(): string | null {
		const active = this.getActive();
		if (!active) return null;
		const rowId = this.cached?.rowId ?? null;
		return rowId && rowId !== "env" ? rowId : null;
	}

	// ── mode ───────────────────────────────────────────────────────────────────

	/**
	 * Read the current mode. Always resolves fresh from the DB so there is no
	 * stale-cache issue. The user's explicit choice (set via {@link setMode}) is
	 * stored in `engine.mode`; on first boot the setting is seeded by
	 * {@link onModuleInit} with {@link autoMode}.
	 */
	getMode(): "intelligence" | "news" {
		const persisted = this.history.getSetting<"intelligence" | "news">(
			"engine.mode",
			this.autoMode(),
		);
		return persisted;
	}

	/**
	 * Persist the user's mode choice. Once set, every {@link getMode} call reads
	 * this value until the user changes it again.
	 */
	setMode(mode: "intelligence" | "news"): void {
		this.history.setSetting("engine.mode", mode);
		this.invalidate();
		this.logger.log(`mode set by user: ${mode}`);
	}

	/**
	 * Auto-detected mode: returns "intelligence" if {@link buildActive} can
	 * resolve a working provider (key decrypts + instantiates), "news" otherwise.
	 * Used as the fallback when no user preference has ever been stored.
	 */
	autoMode(): "intelligence" | "news" {
		return this.buildActive() ? "intelligence" : "news";
	}

	/** The ID of the provider the user explicitly selected as active, if any. */
	getActiveProviderId(): string | null {
		return this.history.getSetting<string | null>(
			"engine.activeProviderId",
			null,
		);
	}

	/** Set which provider is active (only one at a time). */
	setActiveProviderId(id: string | null): void {
		if (id === null) {
			// `app_settings.value` is NOT NULL, so clearing means deleting the
			// row — the getter then falls back to "most recent enabled".
			this.db.db
				.delete(appSettings)
				.where(eq(appSettings.key, "engine.activeProviderId"))
				.run();
		} else {
			this.history.setSetting("engine.activeProviderId", id);
		}
		this.invalidate();
	}

	/** Live rate-limiter state (for progress UI). */
	get rateLimit(): { capacity: number; inFlight: number; spacingMs: number } {
		return {
			capacity: this.limiter.capacity,
			inFlight: this.limiter.inFlight,
			spacingMs: this.limiter.spacingMs,
		};
	}

	/**
	 * Rate-limited analyze. Awaits a free slot before invoking the provider,
	 * records token usage when it returns, and re-throws on failure (still
	 * recorded as a failed event).
	 */
	async analyze(input: AnalyzeInput): Promise<InsightDraft> {
		const result = await this.invokeWithBudget("analyze", (provider) =>
			provider.analyze(input),
		);
		return result.draft;
	}

	/**
	 * Free-form generation (v1.1.0). Used by the Profile page to build a
	 * behavior summary from history and to improve the user's custom
	 * instruction draft. Same rate-limiting + usage recording as `analyze`.
	 */
	async generate(input: GenerateInput): Promise<string> {
		const result = await this.invokeWithBudget("generate", (provider) =>
			provider.generate(input),
		);
		return result.draft;
	}

	/**
	 * Period-summary generation. Like {@link generate}, the prompt is split into
	 * a system instruction and a user message that providers map onto their
	 * native chat roles — the caller owns the full prompt shape (unlike
	 * {@link analyze}, which re-wraps with the per-article prompt). Used by
	 * `IntelligenceService.summarizePeriod()` to produce a rich, multi-point
	 * briefing over a whole period's stories. The caller parses the returned
	 * JSON itself (the schema is summary-specific, not the flat `InsightDraft`).
	 */
	async summarize(input: GenerateInput): Promise<string> {
		const result = await this.invokeWithBudget("summarize", (provider) =>
			provider.generate(input),
		);
		return result.draft;
	}

	/**
	 * Lower-level entry point used by the analyzer node, summary service, and
	 * AI search. Returns the full result with token counts. ALWAYS rate-limited.
	 */
	async invokeWithBudget<T>(
		operation: "analyze" | "summarize" | "search" | "verify" | "generate",
		body: (provider: LlmProvider) => Promise<T>,
	): Promise<{ draft: T; usage: AnalyzeResult["usage"] }> {
		const provider = this.getActive();
		if (!provider) {
			throw this.unavailableException();
		}

		await this.limiter.acquire(operation);
		const start = Date.now();
		try {
			const draft = await body(provider);
			const durationMs = Date.now() - start;
			// Providers don't all expose token metadata; we estimate from the
			// draft size when it's a string-ish value.
			const responseText =
				typeof draft === "string" ? draft : JSON.stringify(draft);
			const usage = {
				promptTokens: 0,
				completionTokens: Math.ceil(responseText.length / 4),
				totalTokens: Math.ceil(responseText.length / 4),
				durationMs,
			};
			await this.usage.record({
				operation,
				providerKind: provider.kind,
				responseText,
				durationMs,
				ok: true,
			});
			return { draft, usage };
		} catch (err) {
			await this.usage.record({
				operation,
				providerKind: provider.kind,
				durationMs: Date.now() - start,
				ok: false,
			});
			throw this.mapProviderError(err);
		}
	}

	/** Drop the cached provider so the next call re-reads from the DB. */
	invalidate(): void {
		this.cached = null;
	}

	/** Count enabled provider rows (for diagnostics). */
	private countProviders(): number {
		const row = this.db.rawDb
			.prepare(`SELECT count(*) AS n FROM llm_providers WHERE enabled = 1`)
			.get() as { n: number } | undefined;
		return row?.n ?? 0;
	}

	// ── active provider resolution ───────────────────────────────────────────

	private getActive(): LlmProvider | null {
		if (this.cached) return this.cached.provider;
		const built = this.buildActive();
		if (built) {
			this.cached = built;
			return built.provider;
		}
		return null;
	}

	private peekActive(): { kind: LlmProviderKind } | null {
		const built = this.buildActive();
		if (!built) return null;
		this.cached = built;
		return { kind: built.provider.kind };
	}

	/**
	 * Builds the active provider without caching. Priority:
	 *   1. DB row matching `engine.activeProviderId` (if set).
	 *   2. Most recent enabled DB row with a decryptable secret/baseUrl.
	 *   3. Env-var fallback (dev convenience).
	 */
	private buildActive(): { provider: LlmProvider; rowId: string } | null {
		const activeId = this.getActiveProviderId();
		const rows = this.db.rawDb
			.prepare(
				`SELECT * FROM llm_providers WHERE enabled = 1 ORDER BY created_at DESC LIMIT 8`,
			)
			.all() as Array<{
			id: string;
			kind: LlmProviderKind;
			label: string;
			encrypted_api_key: string | null;
			default_model: string | null;
			base_url: string | null;
			reasoning_effort: string | null;
		}>;

		// 1. Try the user's explicitly selected provider first.
		if (activeId) {
			const chosen = rows.find((r) => r.id === activeId);
			if (chosen) {
				const built = this.tryBuild(chosen);
				if (built) return built;
			}
		}

		// 2. DB rows (most recent first).
		for (const row of rows) {
			const built = this.tryBuild(row);
			if (built) return built;
		}

		// 3. Env fallback.
		const env = this.envProvider();
		if (env) {
			const provider = this.instantiate(env.kind, env.opts);
			if (provider) return { provider, rowId: "env" };
		}

		return null;
	}

	/** Try to instantiate a provider from a DB row. Returns null on failure. */
	private tryBuild(row: {
		id: string;
		kind: LlmProviderKind;
		label: string;
		encrypted_api_key: string | null;
		default_model: string | null;
		base_url: string | null;
		reasoning_effort: string | null;
	}): { provider: LlmProvider; rowId: string } | null {
		const opts: ProviderConstructorOpts = {
			model: row.default_model ?? undefined,
			baseUrl: row.base_url ?? undefined,
			reasoningEffort: row.reasoning_effort ?? undefined,
		};
		if (row.encrypted_api_key) {
			try {
				opts.apiKey = this.crypto.decrypt(row.encrypted_api_key);
			} catch {
				this.logger.warn(`failed to decrypt key for ${row.label} — skipping`);
				return null;
			}
		}
		const provider = this.instantiate(row.kind, opts);
		if (provider) return { provider, rowId: row.id };
		return null;
	}

	private instantiate(
		kind: LlmProviderKind,
		opts: ProviderConstructorOpts,
	): LlmProvider | null {
		try {
			switch (kind) {
				case "openai":
					if (!opts.apiKey) return null;
					return new OpenAiProvider({
						apiKey: opts.apiKey,
						model: opts.model,
						baseUrl: opts.baseUrl,
					});
				case "gemini":
					if (!opts.apiKey) return null;
					return new GeminiProvider({ apiKey: opts.apiKey, model: opts.model });
				case "anthropic":
					if (!opts.apiKey) return null;
					return new AnthropicProvider({
						apiKey: opts.apiKey,
						model: opts.model,
					});
				case "ollama":
					// v1.8.1 — apiKey is optional (local needs none; Ollama Cloud
					// sends it as a bearer header). tryBuild already decrypted the
					// stored key into opts.apiKey when one exists.
					return new OllamaProvider({
						baseUrl: opts.baseUrl,
						model: opts.model,
						apiKey: opts.apiKey,
					});
				case "opencode":
					// v1.8.6 — OpenCode Zen / Go. Key required; the base URL picks
					// the plan (pay-as-you-go vs subscription).
					if (!opts.apiKey) return null;
					return new OpenCodeProvider({
						apiKey: opts.apiKey,
						model: opts.model,
						baseUrl: opts.baseUrl,
						reasoningEffort: opts.reasoningEffort,
					});
				default:
					return null;
			}
		} catch (err) {
			this.logger.warn(
				`failed to instantiate ${kind}: ${(err as Error).message}`,
			);
			return null;
		}
	}

	private envProvider(): {
		kind: LlmProviderKind;
		opts: ProviderConstructorOpts;
	} | null {
		const openai = this.config.get<string>("OPENAI_API_KEY");
		if (openai) {
			return {
				kind: "openai",
				opts: {
					apiKey: openai,
					model: this.config.get<string>("OPENAI_MODEL") ?? undefined,
				},
			};
		}
		const gemini = this.config.get<string>("GEMINI_API_KEY");
		if (gemini) {
			return {
				kind: "gemini",
				opts: {
					apiKey: gemini,
					model: this.config.get<string>("GEMINI_MODEL") ?? undefined,
				},
			};
		}
		const anthropic = this.config.get<string>("ANTHROPIC_API_KEY");
		if (anthropic) {
			return {
				kind: "anthropic",
				opts: {
					apiKey: anthropic,
					model: this.config.get<string>("ANTHROPIC_MODEL") ?? undefined,
				},
			};
		}
		return null;
	}

	// ── DB CRUD used by LlmController ────────────────────────────────────────

	async listProviders() {
		return this.db.db
			.select()
			.from(llmProvidersTable)
			.orderBy(llmProvidersTable.createdAt);
	}

	/**
	 * Health of a provider's stored key, from the client's point of view:
	 * decryptable ("ok"), never set ("missing"), or present but unreadable
	 * ("undecryptable" — e.g. the local master salt was lost in a restore or
	 * data-dir reset). The Settings UI uses this to tell the user a key must be
	 * re-entered instead of silently reporting "key stored" while the LLM stays
	 * unreachable.
	 */
	keyStatus(
		encryptedApiKey: string | null,
	): "ok" | "missing" | "undecryptable" {
		if (!encryptedApiKey) return "missing";
		try {
			this.crypto.decrypt(encryptedApiKey);
			return "ok";
		} catch {
			return "undecryptable";
		}
	}

	/**
	 * Why the AI provider can't be used right now — or null when it can.
	 * Distinguishes the three cases the UI can act on: nothing configured,
	 * a configured key that was never entered, or a key that can no longer be
	 * decrypted (e.g. the local master salt was lost in a restore).
	 */
	unavailableReason():
		"not-configured" | "key-missing" | "key-undecryptable" | null {
		if (this.buildActive()) return null;
		const rows = this.db.rawDb
			.prepare(`SELECT encrypted_api_key FROM llm_providers WHERE enabled = 1`)
			.all() as Array<{ encrypted_api_key: string | null }>;
		if (rows.length === 0) return "not-configured";
		if (
			rows.some((r) => this.keyStatus(r.encrypted_api_key) === "undecryptable")
		) {
			return "key-undecryptable";
		}
		if (rows.some((r) => this.keyStatus(r.encrypted_api_key) === "missing")) {
			return "key-missing";
		}
		return "not-configured";
	}

	/** A structured 400 explaining why the AI provider is unavailable. */
	unavailableException(): HttpException {
		const reason = this.unavailableReason() ?? "not-configured";
		const code =
			reason === "key-undecryptable"
				? "LLM_KEY_UNDECRYPTABLE"
				: reason === "key-missing"
					? "LLM_KEY_MISSING"
					: "LLM_NOT_CONFIGURED";
		const message =
			reason === "key-undecryptable"
				? "The AI provider's API key can't be decrypted — remove the provider and add it again in Settings."
				: reason === "key-missing"
					? "The active AI provider has no API key — re-enter it in Settings."
					: "No LLM provider is configured — add one in Settings or set an OPENAI_API_KEY / GEMINI_API_KEY / ANTHROPIC_API_KEY environment variable.";
		return new BadRequestException({ code, message });
	}

	/**
	 * Maps a failed provider call to a structured error code so the UI can say
	 * WHY the AI request failed (bad key, rate limit, unreachable). Errors that
	 * don't look like provider failures (domain errors, already-structured
	 * exceptions) pass through untouched.
	 */
	private mapProviderError(err: unknown): unknown {
		if (err instanceof HttpException) return err;
		// Any failure raised by the provider call is a provider failure; never
		// let it surface as an opaque 500. Unknown ones get a generic code the UI
		// can localize.
		const code = providerErrorCode(err) ?? "LLM_ERROR";
		const message = (err as Error).message || "AI provider request failed.";
		return new BadRequestException({ code, message });
	}

	/** Plan-aware fallback list (OpenCode has separate Zen/Go catalogs). */
	private fallbackFor(kind: LlmProviderKind, baseUrl: string | null) {
		return kind === "opencode"
			? opencodeFallbackModels(openCodePlan(baseUrl ?? undefined))
			: fallbackModels(kind);
	}

	/**
	 * Live model list for one saved provider (v1.8.5). Uses the provider's own
	 * documented models endpoint; on failure returns a small stable fallback so
	 * the reader can still type an id manually. Never includes the API key or
	 * the provider's raw error text (URLs can carry keys).
	 */
	async listModels(providerId: string): Promise<LlmModelCatalog> {
		const id = (providerId ?? "").trim();
		const cached = this.modelCache.get(id);
		if (cached && Date.now() - cached.at < 5 * 60_000) return cached.catalog;

		const row = this.findProviderRow(id);
		const built = this.tryBuild(row);
		if (!built) {
			return {
				providerId: id,
				kind: row.kind,
				source: "fallback",
				models: this.fallbackFor(row.kind, row.base_url),
				fetchedAt: Date.now(),
				error: "unavailable",
			};
		}

		let catalog: LlmModelCatalog;
		try {
			const models = built.provider.listModels
				? await built.provider.listModels()
				: [];
			if (models.length === 0) throw new Error("empty model list");
			catalog = {
				providerId: id,
				kind: row.kind,
				source: "api",
				models,
				fetchedAt: Date.now(),
				error: null,
			};
		} catch (err) {
			this.logger.warn(
				`model list failed for ${row.kind}: ${(err as Error).message.slice(0, 120)}`,
			);
			catalog = {
				providerId: id,
				kind: row.kind,
				source: "fallback",
				models: this.fallbackFor(row.kind, row.base_url),
				fetchedAt: Date.now(),
				error: "unavailable",
			};
		}
		this.modelCache.set(id, { at: Date.now(), catalog });
		while (this.modelCache.size > 20) {
			const oldest = this.modelCache.keys().next().value;
			if (oldest === undefined) break;
			this.modelCache.delete(oldest);
		}
		return catalog;
	}

	/**
	 * Verify one saved provider without switching the active one (v1.8.6).
	 * Lets Settings test a newly added OpenCode (or any) provider directly.
	 */
	async verifyProvider(
		providerId: string,
	): Promise<{ ok: boolean; kind: LlmProviderKind }> {
		const row = this.findProviderRow(providerId);
		const built = this.tryBuild(row);
		if (!built) return { ok: false, kind: row.kind };
		try {
			// A test is a real provider call; respect the same limiter as
			// analyses so repeated clicks can't hit the provider's RPM.
			await this.limiter.acquire("verify");
			return {
				ok: await built.provider.verify(),
				kind: built.provider.kind,
			};
		} catch {
			return { ok: false, kind: built.provider.kind };
		}
	}

	/**
	 * Usage/allowance for one saved provider (v1.8.6). Only OpenCode reports
	 * Go meters; every other provider returns null meters.
	 */
	async providerUsage(providerId: string): Promise<LlmProviderUsage> {
		const row = this.findProviderRow(providerId);
		const built = this.tryBuild(row);
		const plan =
			row.kind === "opencode" ? openCodePlan(row.base_url ?? undefined) : null;
		if (!built || !built.provider.usage) {
			return {
				providerId: row.id,
				kind: row.kind,
				plan,
				meters: null,
				error: built ? null : "unavailable",
				fetchedAt: Date.now(),
			};
		}
		const snapshot = await built.provider.usage();
		return {
			providerId: row.id,
			kind: row.kind,
			plan: snapshot.plan,
			meters: snapshot.meters,
			error: snapshot.error,
			fetchedAt: Date.now(),
		};
	}

	/** Fetch one provider row or throw a structured 404. */
	private findProviderRow(providerId: string) {
		const id = (providerId ?? "").trim();
		const row = this.db.rawDb
			.prepare("SELECT * FROM llm_providers WHERE id = ? LIMIT 1")
			.get(id) as
			| {
					id: string;
					kind: LlmProviderKind;
					label: string;
					encrypted_api_key: string | null;
					default_model: string | null;
					base_url: string | null;
					reasoning_effort: string | null;
			  }
			| undefined;
		if (!row) throw new NotFoundException(`LLM provider ${id} not found`);
		return row;
	}

	async saveProvider(input: {
		id?: string;
		kind: LlmProviderKind;
		label: string;
		apiKey?: string;
		defaultModel?: string;
		baseUrl?: string;
		reasoningEffort?: string | null;
		enabled?: boolean;
	}) {
		const encryptedApiKey = input.apiKey
			? this.crypto.encrypt(input.apiKey)
			: null;
		const reasoningEffort = input.reasoningEffort?.trim() || null;
		const id = input.id ?? `llm-${Date.now().toString(36)}`;
		const existing = await this.db.db
			.select()
			.from(llmProvidersTable)
			.where(eq(llmProvidersTable.id, id));

		if (existing.length > 0) {
			await this.db.db
				.update(llmProvidersTable)
				.set({
					label: input.label,
					kind: input.kind,
					defaultModel: input.defaultModel ?? null,
					baseUrl: input.baseUrl ?? null,
					// Omitted keeps the saved effort; explicit null/"" clears it.
					reasoningEffort:
						input.reasoningEffort !== undefined
							? reasoningEffort
							: (existing[0]?.reasoningEffort ?? null),
					enabled: input.enabled ?? true,
					// Only overwrite the key when a new one was supplied.
					encryptedApiKey:
						encryptedApiKey ?? existing[0]?.encryptedApiKey ?? null,
				})
				.where(eq(llmProvidersTable.id, id));
		} else {
			await this.db.db.insert(llmProvidersTable).values({
				id,
				kind: input.kind,
				label: input.label,
				encryptedApiKey,
				defaultModel: input.defaultModel ?? null,
				baseUrl: input.baseUrl ?? null,
				reasoningEffort,
				enabled: input.enabled ?? true,
			});
		}

		this.invalidate();
		this.modelCache.delete(id);
		return this.db.db
			.select()
			.from(llmProvidersTable)
			.where(eq(llmProvidersTable.id, id));
	}

	async deleteProvider(id: string) {
		await this.db.db
			.delete(llmProvidersTable)
			.where(eq(llmProvidersTable.id, id));
		this.invalidate();
		this.modelCache.delete(id);
	}
}
