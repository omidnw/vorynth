import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	Post,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LlmService } from "./llm.service.js";
import { UsageService } from "./usage.service.js";
import type { EngineStatus } from "@vorynth/types";
import { VORYNTH_VERSION } from "@vorynth/types";
import { DatabaseService } from "../../db/database.service.js";
import { eq, sql } from "drizzle-orm";
import { sources, articles } from "../../db/schema.js";
import type { LlmProviderKind } from "./llm-provider.js";

/**
 * LLM provider configuration + engine status + usage endpoints.
 *
 *   GET    /llm/mode                current mode (intelligence | news)
 *   POST   /llm/mode                set mode
 *   GET    /llm/providers           list configured providers (no secrets)
 *   POST   /llm/providers           create or update a provider (+ encrypted key)
 *   DELETE /llm/providers/:id       remove a provider
 *   POST   /llm/providers/:id/activate  set the active provider
 *   GET    /llm/status              active provider + live rate-limit state
 *   POST   /llm/verify              onboarding "verify connection" check
 *   GET    /llm/usage               aggregated token/request spend (Settings)
 *   DELETE /llm/usage               reset usage history
 *   GET    /status                  full engine status for the frontend
 */
@Controller()
export class LlmController {
	constructor(
		@Inject(LlmService) private readonly llm: LlmService,
		@Inject(UsageService) private readonly usageSvc: UsageService,
		@Inject(ConfigService) private readonly config: ConfigService,
		@Inject(DatabaseService) private readonly db: DatabaseService,
	) {}

	@Get("llm/mode")
	mode() {
		return { mode: this.llm.getMode() };
	}

	@Post("llm/mode")
	async setMode(@Body() body: { mode: "intelligence" | "news" }) {
		this.llm.setMode(body.mode);
		return { mode: this.llm.getMode() };
	}

	@Post("llm/providers/:id/activate")
	async activateProvider(@Param("id") id: string) {
		this.llm.setActiveProviderId(id);
		return { activeProviderId: id };
	}

	@Get("llm/providers")
	async list() {
		const rows = await this.llm.listProviders();
		// Never return the encrypted blob to the client.
		return rows.map((r) => ({
			id: r.id,
			kind: r.kind,
			label: r.label,
			apiKeyStored: Boolean(r.encryptedApiKey),
			keyStatus: this.llm.keyStatus(r.encryptedApiKey),
			defaultModel: r.defaultModel,
			baseUrl: r.baseUrl,
			reasoningEffort: r.reasoningEffort,
			enabled: r.enabled,
		}));
	}

	@Post("llm/providers")
	async save(
		@Body()
		body: {
			id?: string;
			kind: LlmProviderKind;
			label: string;
			apiKey?: string;
			defaultModel?: string;
			baseUrl?: string;
			reasoningEffort?: string | null;
			enabled?: boolean;
		},
	) {
		const [row] = await this.llm.saveProvider(body);
		return row;
	}

	@Delete("llm/providers/:id")
	async remove(@Param("id") id: string) {
		await this.llm.deleteProvider(id);
		return { id, removed: true };
	}

	@Get("llm/status")
	async status() {
		const ok = await this.llm.isAvailable();
		return {
			configured: ok,
			providerKind: ok ? this.llm.activeKind : null,
			// v1.8.6 — the real active row, so Settings can highlight it.
			activeProviderId: this.llm.activeProviderRowId,
			unavailableReason: ok ? null : this.llm.unavailableReason(),
			rateLimit: this.llm.rateLimit,
		};
	}

	@Post("llm/verify")
	async verify() {
		const ok = await this.llm.isAvailable();
		return { ok, providerKind: this.llm.activeKind };
	}

	/** v1.8.5 — live model catalog for one saved provider (Settings picker). */
	@Get("llm/providers/:id/models")
	async models(@Param("id") id: string) {
		return this.llm.listModels(id);
	}

	/** v1.8.6 — verify one saved provider without making it active. */
	@Post("llm/providers/:id/verify")
	async verifyProvider(@Param("id") id: string) {
		return this.llm.verifyProvider(id);
	}

	/** v1.8.6 — OpenCode Go allowance meters for one saved provider. */
	@Get("llm/providers/:id/usage")
	async providerUsage(@Param("id") id: string) {
		return this.llm.providerUsage(id);
	}

	@Get("llm/usage")
	async usage() {
		return this.usageSvc.summary();
	}

	@Delete("llm/usage")
	async resetUsage() {
		await this.usageSvc.reset();
		return { ok: true };
	}

	@Get("status")
	async engineStatus(): Promise<EngineStatus> {
		const configured = await this.llm.isAvailable();

		const enabledSources = await this.db.db
			.select({ count: sql<number>`count(*)` })
			.from(sources)
			.where(eq(sources.enabled, true));
		const totalSources = await this.db.db
			.select({ count: sql<number>`count(*)` })
			.from(sources);
		const totalArticles = await this.db.db
			.select({ count: sql<number>`count(*)` })
			.from(articles);

		return {
			ready: true,
			version: VORYNTH_VERSION,
			llm: {
				configured,
				providerKind: configured ? this.llm.activeKind : null,
				mode: this.llm.getMode(),
				activeProviderId: this.llm.activeProviderRowId,
			},
			sources: {
				total: Number(totalSources[0]?.count ?? 0),
				enabled: Number(enabledSources[0]?.count ?? 0),
			},
			articles: {
				total: Number(totalArticles[0]?.count ?? 0),
			},
		};
	}
}
