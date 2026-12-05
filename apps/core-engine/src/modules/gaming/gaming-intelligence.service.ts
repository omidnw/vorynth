import {
	BadRequestException,
	ConflictException,
	HttpException,
	Inject,
	Injectable,
	Logger,
	NotFoundException,
	ServiceUnavailableException,
	UnprocessableEntityException,
} from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";
import type {
	GamingIntelligenceKind,
	GamingIntelligenceList,
	GamingIntelligenceListItem,
	GamingIntelligencePayload,
	GamingIntelligenceRecord,
	GamingIntelligenceStatus,
	GamingNoteKind,
	GamingPatchSnapshot,
	GenerateGamingIntelligenceInput,
} from "@vorynth/types";
import { DatabaseService } from "../../db/database.service.js";
import {
	gamingGames,
	gamingIntelligence,
	gamingNotes,
	type GamingGameRow,
	type GamingIntelligenceRow,
	type GamingNoteRow,
	userProfile,
} from "../../db/schema.js";
import { LlmService } from "../llm/llm.service.js";
import { PluginsService } from "../plugins/plugins.service.js";
import { GAMING_PLUGIN_ID } from "./gaming.service.js";
import {
	buildGamingIntelligencePrompt,
	MAX_PROMPT_NOTE_CHARS,
	parseGamingIntelligenceDraft,
	validateGamingIntelligenceDraft,
} from "./gaming-intelligence.prompts.js";
import { sanitizeGamingText, sanitizeGamingTitle } from "./gaming.sanitize.js";

const KINDS: GamingIntelligenceKind[] = ["brief", "summary", "compare"];

/**
 * Dedicated Gaming patch intelligence (v1.8.4).
 *
 * Explicit, user-triggered only. It reads cached, sanitized Gaming patch notes
 * (never News articles, Archive rows, FTS, Steam keys or account data), sends
 * only those bounded notes to the already-configured LLM, validates every
 * citation/value against the supplied snapshots, and stores the result in the
 * dedicated `gaming_intelligence` history table.
 *
 * Identity: sourcePlugin="gaming", provider, providerAppId, kind, language,
 * latest/baseline stable note ids + content hashes, timestamps. The unique
 * input hash makes identical requests coalesce and prevents duplicate history.
 */
@Injectable()
export class GamingIntelligenceService {
	private readonly logger = new Logger("GamingIntelligence");
	private readonly inFlight = new Map<
		string,
		Promise<GamingIntelligenceRecord>
	>();

	constructor(
		@Inject(DatabaseService) private readonly db: DatabaseService,
		@Inject(LlmService) private readonly llm: LlmService,
		@Inject(PluginsService) private readonly plugins: PluginsService,
	) {}

	async status(): Promise<GamingIntelligenceStatus> {
		return {
			available: await this.llm.isAvailable(),
			language: await this.readIntelligenceLanguage(),
		};
	}

	/** Explicit generation — the only path that calls the LLM. */
	async generate(
		appIdInput: string,
		input: GenerateGamingIntelligenceInput,
		providerInput?: string,
	): Promise<GamingIntelligenceRecord> {
		await this.assertEnabled();
		const provider = this.normalizeProvider(providerInput);
		const appId = (appIdInput ?? "").trim();
		if (!appId || appId.length > 32) {
			throw new BadRequestException({
				code: "GAMING_INVALID_APP_ID",
				message: "A valid game identity is required.",
			});
		}
		const kind = input?.kind;
		if (!kind || !KINDS.includes(kind)) {
			throw new BadRequestException({
				code: "GAMING_INVALID_KIND",
				message: "Choose Brief, Summary or Compare.",
			});
		}
		const game = await this.gameRow(provider, appId);
		if (!game) {
			throw new NotFoundException(`game ${provider}:${appId} is not followed`);
		}
		const patchNotes = await this.patchNotes(game);
		const latestRow = patchNotes[0];
		if (!latestRow) {
			throw new BadRequestException({
				code: "GAMING_NO_PATCH_NOTES",
				message:
					"No cached patch notes yet. Refresh this game to fetch its official notes.",
			});
		}
		const latest = this.toSnapshot(latestRow, "latest");
		if (!latest.contentText) {
			throw new BadRequestException({
				code: "GAMING_NO_PATCH_TEXT",
				message: "The cached patch note has no readable text yet.",
			});
		}

		let baseline: GamingPatchSnapshot | null = null;
		if (kind === "compare") {
			const earlier = patchNotes.slice(1);
			if (earlier.length === 0) {
				throw new BadRequestException({
					code: "GAMING_NO_EARLIER_PATCH",
					message: "No earlier patch is cached to compare with yet.",
				});
			}
			const requested = input.baselineNoteId?.trim();
			let baselineRow: GamingNoteRow | undefined;
			if (requested) {
				baselineRow = earlier.find((note) => note.id === requested);
				if (!baselineRow) {
					throw new BadRequestException({
						code: "GAMING_INVALID_BASELINE",
						message:
							"Choose an earlier cached patch note from this game as the baseline.",
					});
				}
			} else {
				baselineRow = earlier[0];
			}
			baseline = this.toSnapshot(baselineRow!, "baseline");
			if (!baseline.contentText) {
				throw new BadRequestException({
					code: "GAMING_NO_PATCH_TEXT",
					message: "The selected earlier patch note has no readable text yet.",
				});
			}
		}

		const language = await this.readIntelligenceLanguage();
		const sources = baseline ? [latest, baseline] : [latest];
		const inputHash = this.hashInput({
			provider,
			appId,
			kind,
			language,
			latest,
			baseline,
		});

		const cached = await this.byHash(inputHash);
		if (cached) return cached;
		const pending = this.inFlight.get(inputHash);
		if (pending) return pending;

		// A cached result is returned even without a live model; only a cache
		// miss needs the configured provider. The in-flight entry is set before
		// awaiting availability so two identical explicit clicks coalesce into
		// one generation.
		const task = (async () => {
			if (!(await this.llm.isAvailable())) {
				throw new BadRequestException({
					code: "GAMING_LLM_UNAVAILABLE",
					message:
						"Patch analysis needs Intelligence mode and a configured AI provider. Set one up in Settings.",
				});
			}
			return this.runGeneration({
				game,
				kind,
				language,
				sources,
				inputHash,
				latest,
				baseline,
			});
		})().finally(() => this.inFlight.delete(inputHash));
		this.inFlight.set(inputHash, task);
		return task;
	}

	async list(
		filters: {
			game?: string;
			provider?: string;
			kind?: string;
		} = {},
	): Promise<GamingIntelligenceList> {
		await this.assertEnabled();
		const conditions = [eq(gamingIntelligence.sourcePlugin, "gaming")];
		const provider = filters.provider?.trim().toLowerCase();
		if (provider) {
			conditions.push(eq(gamingIntelligence.provider, provider));
		}
		const kind = filters.kind?.trim();
		if (kind && KINDS.includes(kind as GamingIntelligenceKind)) {
			conditions.push(
				eq(gamingIntelligence.kind, kind as GamingIntelligenceKind),
			);
		}
		const game = filters.game?.trim();
		if (game) {
			const like = `%${game}%`;
			conditions.push(
				sql`(${gamingIntelligence.gameTitle} LIKE ${like} OR ${gamingIntelligence.providerAppId} LIKE ${like})`,
			);
		}
		const rows = await this.db.db
			.select()
			.from(gamingIntelligence)
			.where(and(...conditions))
			.orderBy(desc(gamingIntelligence.createdAt))
			.all();
		const providerRows = await this.db.db
			.selectDistinct({ provider: gamingIntelligence.provider })
			.from(gamingIntelligence)
			.where(eq(gamingIntelligence.sourcePlugin, "gaming"))
			.all();
		return {
			items: rows.map((row) => this.toListItem(row)),
			providers: providerRows.map((row) => row.provider),
			kinds: [...KINDS],
		};
	}

	async get(id: string): Promise<GamingIntelligenceRecord | null> {
		await this.assertEnabled();
		const row = await this.db.db
			.select()
			.from(gamingIntelligence)
			.where(
				and(
					eq(gamingIntelligence.id, id),
					eq(gamingIntelligence.sourcePlugin, "gaming"),
				),
			)
			.get();
		return row ? this.toRecord(row) : null;
	}

	// ── generation ──────────────────────────────────────────────────────────

	private async runGeneration(input: {
		game: GamingGameRow;
		kind: GamingIntelligenceKind;
		language: string;
		sources: GamingPatchSnapshot[];
		inputHash: string;
		latest: GamingPatchSnapshot;
		baseline: GamingPatchSnapshot | null;
	}): Promise<GamingIntelligenceRecord> {
		const { system, user } = buildGamingIntelligencePrompt({
			kind: input.kind,
			gameTitle: input.game.title,
			language: input.language,
			sources: input.sources,
		});

		let draftText: string;
		let totalTokens: number;
		try {
			const result = await this.llm.invokeWithBudget("summarize", (provider) =>
				provider.generate({
					system,
					user,
					outputLanguage: input.language,
				}),
			);
			draftText = result.draft;
			totalTokens = result.usage.totalTokens;
		} catch (err) {
			if (err instanceof HttpException) throw err;
			this.logger.warn(
				`gaming intelligence generation failed for ${input.game.id}: ${(err as Error).message}`,
			);
			throw new ServiceUnavailableException({
				code: "GAMING_INTELLIGENCE_FAILED",
				message: "The AI analysis could not be generated right now.",
			});
		}

		const draft = parseGamingIntelligenceDraft(draftText);
		if (!draft) {
			throw new UnprocessableEntityException({
				code: "GAMING_INTELLIGENCE_INVALID",
				message: "The AI returned an invalid analysis. Try again.",
			});
		}
		const payload = validateGamingIntelligenceDraft(draft, {
			kind: input.kind,
			language: input.language,
			sources: input.sources,
		});
		if (!payload) {
			throw new UnprocessableEntityException({
				code: "GAMING_INTELLIGENCE_NO_EVIDENCE",
				message:
					"The AI returned no claims that could be verified against the cited notes.",
			});
		}

		const now = new Date();
		await this.db.db
			.insert(gamingIntelligence)
			.values({
				id: randomUUID(),
				sourcePlugin: "gaming",
				provider: input.game.provider,
				providerAppId: input.game.appId,
				gameTitle: input.game.title,
				kind: input.kind,
				language: input.language,
				inputHash: input.inputHash,
				latestNoteId: input.latest.id,
				latestPublishedAt: new Date(input.latest.publishedAt),
				baselineNoteId: input.baseline?.id ?? null,
				baselinePublishedAt: input.baseline
					? new Date(input.baseline.publishedAt)
					: null,
				payload,
				tokensUsed: totalTokens,
				createdAt: now,
				updatedAt: now,
			})
			.onConflictDoNothing({ target: gamingIntelligence.inputHash })
			.run();

		const stored = await this.byHash(input.inputHash);
		if (stored) return stored;
		throw new ServiceUnavailableException({
			code: "GAMING_INTELLIGENCE_FAILED",
			message: "The analysis was generated but could not be stored.",
		});
	}

	// ── reads ───────────────────────────────────────────────────────────────

	private async gameRow(
		provider: string,
		appId: string,
	): Promise<GamingGameRow | null> {
		const row = await this.db.db
			.select()
			.from(gamingGames)
			.where(
				and(eq(gamingGames.provider, provider), eq(gamingGames.appId, appId)),
			)
			.get();
		return row ?? null;
	}

	private async patchNotes(game: GamingGameRow): Promise<GamingNoteRow[]> {
		return this.db.db
			.select()
			.from(gamingNotes)
			.where(
				and(
					eq(gamingNotes.provider, game.provider),
					eq(gamingNotes.appId, game.appId),
					eq(gamingNotes.kind, "patch"),
				),
			)
			.orderBy(desc(gamingNotes.publishedAt), desc(gamingNotes.id))
			.all();
	}

	private toSnapshot(
		row: GamingNoteRow,
		role: "latest" | "baseline",
	): GamingPatchSnapshot {
		const contentText = sanitizeGamingText(row.contentText).slice(
			0,
			MAX_PROMPT_NOTE_CHARS,
		);
		const title = sanitizeGamingTitle(row.title) || "Patch";
		const contentHash = createHash("sha256")
			.update(
				`${title}\n${row.url}\n${row.publishedAt.getTime()}\n${contentText}`,
			)
			.digest("hex");
		return {
			id: row.id,
			title,
			url: row.url,
			publishedAt: row.publishedAt.getTime(),
			sourceLabel: row.sourceLabel || "Steam (Valve)",
			kind: row.kind as GamingNoteKind,
			contentText,
			contentHash,
			role,
		};
	}

	private hashInput(input: {
		provider: string;
		appId: string;
		kind: GamingIntelligenceKind;
		language: string;
		latest: GamingPatchSnapshot;
		baseline: GamingPatchSnapshot | null;
	}): string {
		return createHash("sha256")
			.update(
				JSON.stringify({
					sourcePlugin: "gaming",
					provider: input.provider,
					providerAppId: input.appId,
					kind: input.kind,
					language: input.language.toLowerCase(),
					latest: {
						id: input.latest.id,
						hash: input.latest.contentHash,
					},
					baseline: input.baseline
						? {
								id: input.baseline.id,
								hash: input.baseline.contentHash,
							}
						: null,
				}),
			)
			.digest("hex");
	}

	private async byHash(
		inputHash: string,
	): Promise<GamingIntelligenceRecord | null> {
		const row = await this.db.db
			.select()
			.from(gamingIntelligence)
			.where(eq(gamingIntelligence.inputHash, inputHash))
			.get();
		return row ? this.toRecord(row) : null;
	}

	private toRecord(row: GamingIntelligenceRow): GamingIntelligenceRecord {
		const payload = this.payloadFromRow(row);
		const latest =
			payload.sources.find((source) => source.role === "latest") ??
			this.minimalSnapshot(row, "latest");
		const baseline =
			payload.sources.find((source) => source.role === "baseline") ?? null;
		return {
			id: row.id,
			sourcePlugin: "gaming",
			provider: row.provider,
			providerAppId: row.providerAppId,
			gameTitle: row.gameTitle,
			kind: row.kind as GamingIntelligenceKind,
			language: row.language,
			inputHash: row.inputHash,
			latest,
			baseline,
			payload,
			tokensUsed: row.tokensUsed,
			createdAt: row.createdAt.getTime(),
			updatedAt: row.updatedAt.getTime(),
		};
	}

	private toListItem(row: GamingIntelligenceRow): GamingIntelligenceListItem {
		const payload = this.payloadFromRow(row);
		const latest =
			payload.sources.find((source) => source.role === "latest") ??
			this.minimalSnapshot(row, "latest");
		const baseline =
			payload.sources.find((source) => source.role === "baseline") ?? null;
		return {
			id: row.id,
			kind: row.kind as GamingIntelligenceKind,
			provider: row.provider,
			providerAppId: row.providerAppId,
			gameTitle: row.gameTitle,
			language: row.language,
			headline: payload.headline,
			latest,
			baseline,
			tokensUsed: row.tokensUsed,
			createdAt: row.createdAt.getTime(),
		};
	}

	private minimalSnapshot(
		row: GamingIntelligenceRow,
		role: "latest" | "baseline",
	): GamingPatchSnapshot {
		return {
			id:
				role === "baseline"
					? (row.baselineNoteId ?? row.latestNoteId)
					: row.latestNoteId,
			title: "Patch",
			url: "",
			publishedAt:
				role === "baseline"
					? (row.baselinePublishedAt ?? row.latestPublishedAt).getTime()
					: row.latestPublishedAt.getTime(),
			sourceLabel: "Steam (Valve)",
			kind: "patch",
			contentText: "",
			contentHash: "",
			role,
		};
	}

	private payloadFromRow(
		row: GamingIntelligenceRow,
	): GamingIntelligencePayload {
		const raw = row.payload;
		if (
			typeof raw === "object" &&
			raw !== null &&
			Array.isArray((raw as GamingIntelligencePayload).sources)
		) {
			return raw as GamingIntelligencePayload;
		}
		return {
			kind: row.kind as GamingIntelligenceKind,
			headline: "",
			summary: "",
			points: [],
			changes: [],
			implications: [],
			fixes: [],
			citations: [],
			sources: [],
			comparison: null,
			language: row.language,
			generatedAt: row.createdAt.getTime(),
			aiGenerated: true,
		};
	}

	private async readIntelligenceLanguage(): Promise<string> {
		const row = await this.db.db
			.select({ lang: userProfile.preferredIntelligenceLanguage })
			.from(userProfile)
			.where(eq(userProfile.id, "default"))
			.get();
		return (row?.lang ?? "en").trim() || "en";
	}

	private normalizeProvider(provider: string | undefined): string {
		const value = (provider ?? "steam").trim().toLowerCase();
		return value.length > 0 && value.length <= 32 ? value : "steam";
	}

	private async assertEnabled(): Promise<void> {
		if (!(await this.plugins.isEnabled(GAMING_PLUGIN_ID))) {
			throw new ConflictException({
				code: "GAMING_DISABLED",
				message: "Gaming is turned off in Settings.",
			});
		}
	}
}
