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
 * Real, step-by-step progress for a Gaming generation (v1.8.6). The job tray
 * renders `stage` in parentheses after the job message, so the reader can see
 * what is actually happening — collecting notes, asking the model, checking
 * its answer, saving — rather than a decorative timer.
 */
export interface GamingIntelligenceProgress {
	/** Plain-English stage, e.g. "sending both patch notes to the AI". */
	stage: string;
	/** Overall 0..1 progress for the job bar. */
	fraction: number;
	/** Whether the AI has actually been asked yet (selects the prefix). */
	phase: "preparing" | "asking";
}

export type GamingIntelligenceProgressCallback = (
	progress: GamingIntelligenceProgress,
) => void;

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
		onProgress?: GamingIntelligenceProgressCallback,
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
		// v1.8.5 — every kind follows the reader's chosen scope. Compare is
		// scoped the same way: the two sides must come from the selected note
		// type, and "all" deliberately allows mixed types (with a UI warning).
		const scopeKind: GamingNoteKind | "all" = normalizeScopeKind(
			input.noteKind,
		);
		const regenerate = input.regenerate === true;
		onProgress?.({
			phase: "preparing",
			stage: "loading the game's saved patch notes",
			fraction: 0.2,
		});
		const game = await this.gameRow(provider, appId);
		if (!game) {
			throw new NotFoundException(`game ${provider}:${appId} is not followed`);
		}
		const scopedNotes = await this.cachedNotes(game, scopeKind);
		onProgress?.({
			phase: "preparing",
			stage: "collecting the notes the AI will read",
			fraction: 0.25,
		});
		const requestedLatest = input.latestNoteId?.trim();
		const latestRow = requestedLatest
			? scopedNotes.find((note) => note.id === requestedLatest)
			: scopedNotes[0];
		if (!latestRow) {
			throw new BadRequestException({
				code: requestedLatest
					? "GAMING_INVALID_LATEST"
					: "GAMING_NO_PATCH_NOTES",
				message: requestedLatest
					? "Choose a cached note from this game in the selected scope."
					: scopeKind === "all"
						? "No cached notes yet. Refresh this game to fetch its official notes."
						: "No cached note of that type yet. Refresh this game or choose another filter.",
			});
		}
		const latest = this.toSnapshot(latestRow, "latest");
		if (!latest.contentText) {
			throw new BadRequestException({
				code: "GAMING_NO_PATCH_TEXT",
				message: "The selected cached note has no readable text yet.",
			});
		}

		let baseline: GamingPatchSnapshot | null = null;
		if (kind === "compare") {
			// The second side is any other cached note in the same scope. The
			// reader picks it explicitly; the default is the next newest note.
			const otherNotes = scopedNotes.filter((note) => note.id !== latestRow.id);
			if (otherNotes.length === 0) {
				throw new BadRequestException({
					code: "GAMING_NO_EARLIER_PATCH",
					message:
						"A second cached note is needed to compare. Refresh this game or choose another scope.",
				});
			}
			const requested = input.baselineNoteId?.trim();
			const baselineRow = requested
				? otherNotes.find((note) => note.id === requested)
				: otherNotes[0];
			if (!baselineRow) {
				throw new BadRequestException({
					code: "GAMING_INVALID_BASELINE",
					message:
						"Choose another cached note from this game in the selected scope.",
				});
			}
			baseline = this.toSnapshot(baselineRow, "baseline");
			if (!baseline.contentText) {
				throw new BadRequestException({
					code: "GAMING_NO_PATCH_TEXT",
					message: "The selected comparison note has no readable text yet.",
				});
			}
		}

		const language = await this.readIntelligenceLanguage();
		const sources = baseline ? [latest, baseline] : [latest];
		// A regeneration deliberately uses a unique cache key so the fresh run is
		// stored as a new history entry instead of reopening the old one. The key
		// still covers every source hash, so it is reproducible for that run.
		const inputHash = this.hashInput({
			provider,
			appId,
			kind,
			scopeKind,
			language,
			latest,
			baseline,
			...(regenerate ? { nonce: randomUUID() } : {}),
		});

		onProgress?.({
			phase: "preparing",
			stage: "checking for a saved analysis",
			fraction: 0.3,
		});
		if (!regenerate) {
			const cached = await this.byHash(inputHash);
			if (cached) {
				onProgress?.({
					phase: "preparing",
					stage: "using the saved analysis — no AI request needed",
					fraction: 0.35,
				});
				return cached;
			}
			const pending = this.inFlight.get(inputHash);
			if (pending) {
				onProgress?.({
					phase: "preparing",
					stage: "joining an identical request already in progress",
					fraction: 0.35,
				});
				return pending;
			}
		}

		// A cached result is returned even without a live model; only a cache
		// miss needs the configured provider. The in-flight entry is set before
		// awaiting availability so two identical explicit clicks coalesce into
		// one generation.
		const task = (async () => {
			onProgress?.({
				phase: "preparing",
				stage: "checking the AI provider",
				fraction: 0.4,
			});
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
				scopeKind,
				language,
				sources,
				inputHash,
				latest,
				baseline,
				onProgress,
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
			// v1.8.6 — accept a game title, AppID, provider name, or a pasted
			// Steam URL (the AppID is extracted). `%`/`_` are literal characters,
			// so a stray wildcard never silently matches everything.
			const term = normalizeGameFilter(game);
			const like = `%${escapeLikePattern(term)}%`;
			conditions.push(
				sql`(${gamingIntelligence.gameTitle} LIKE ${like} ESCAPE '\\' OR ${gamingIntelligence.providerAppId} LIKE ${like} ESCAPE '\\' OR ${gamingIntelligence.provider} LIKE ${like} ESCAPE '\\')`,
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
		scopeKind: GamingNoteKind | "all";
		language: string;
		sources: GamingPatchSnapshot[];
		inputHash: string;
		latest: GamingPatchSnapshot;
		baseline: GamingPatchSnapshot | null;
		onProgress?: GamingIntelligenceProgressCallback;
	}): Promise<GamingIntelligenceRecord> {
		let lastError: unknown = null;
		// v1.8.5 — a long Compare/Summary can hit the model's output limit and
		// return truncated JSON. Retry once with a compact prompt before
		// reporting a failure; never retry an auth/rate-limit/unavailable error.
		for (const compact of [false, true]) {
			try {
				return await this.attemptGeneration(input, compact);
			} catch (err) {
				lastError = err;
				if (compact || !isRetryableGenerationError(err)) break;
				input.onProgress?.({
					phase: "asking",
					stage: "retrying with a shorter prompt",
					fraction: 0.55,
				});
				this.logger.warn(
					`gaming intelligence attempt failed for ${input.game.id} (${input.kind}); retrying compact: ${errorMessage(err)}`,
				);
			}
		}
		throw toGenerationException(lastError);
	}

	private async attemptGeneration(
		input: {
			game: GamingGameRow;
			kind: GamingIntelligenceKind;
			scopeKind: GamingNoteKind | "all";
			language: string;
			sources: GamingPatchSnapshot[];
			inputHash: string;
			latest: GamingPatchSnapshot;
			baseline: GamingPatchSnapshot | null;
			onProgress?: GamingIntelligenceProgressCallback;
		},
		compact: boolean,
	): Promise<GamingIntelligenceRecord> {
		input.onProgress?.({
			phase: "asking",
			stage: "preparing the request for the AI",
			fraction: 0.45,
		});
		const { system, user } = buildGamingIntelligencePrompt({
			kind: input.kind,
			gameTitle: input.game.title,
			language: input.language,
			sources: input.sources,
			compact,
		});

		let draftText: string;
		let totalTokens: number;
		input.onProgress?.({
			phase: "asking",
			stage:
				input.kind === "compare"
					? "sending both patch notes to the AI"
					: "sending the patch note to the AI",
			fraction: 0.5,
		});
		try {
			const result = await this.llm.invokeWithBudget("summarize", (provider) =>
				provider.generate({
					system,
					user,
					outputLanguage: input.language,
					// Bound one round trip; long Compare prompts otherwise sit in
					// the SDK's retry/backoff loop while the provider is busy.
					timeoutMs: compact ? 60_000 : 90_000,
				}),
			);
			draftText = result.draft;
			totalTokens = result.usage.totalTokens;
		} catch (err) {
			this.logger.warn(
				`gaming intelligence provider failed for ${input.game.id}: ${errorMessage(err)}`,
			);
			throw err;
		}

		input.onProgress?.({
			phase: "asking",
			stage: "checking the AI's answer against the notes",
			fraction: 0.8,
		});
		const draft = parseGamingIntelligenceDraft(draftText);
		if (!draft) {
			this.logger.warn(
				`gaming intelligence returned unparseable text for ${input.game.id} (${draftText.length} chars)`,
			);
			throw new UnprocessableEntityException({
				code: "GAMING_INTELLIGENCE_INVALID",
				message:
					"The AI response was incomplete or invalid. Try again — it usually succeeds on the second attempt.",
			});
		}
		const payload = validateGamingIntelligenceDraft(draft, {
			kind: input.kind,
			language: input.language,
			sources: input.sources,
			scopeKind: input.scopeKind,
		});
		if (!payload) {
			throw new UnprocessableEntityException({
				code: "GAMING_INTELLIGENCE_NO_EVIDENCE",
				message:
					"The AI returned no claims that could be verified against the cited notes.",
			});
		}

		input.onProgress?.({
			phase: "asking",
			stage: "saving the analysis",
			fraction: 0.95,
		});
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

	private async cachedNotes(
		game: GamingGameRow,
		scopeKind: GamingNoteKind | "all",
	): Promise<GamingNoteRow[]> {
		const conditions = [
			eq(gamingNotes.provider, game.provider),
			eq(gamingNotes.appId, game.appId),
		];
		if (scopeKind !== "all") {
			conditions.push(eq(gamingNotes.kind, scopeKind));
		}
		return this.db.db
			.select()
			.from(gamingNotes)
			.where(and(...conditions))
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
		scopeKind: GamingNoteKind | "all";
		language: string;
		latest: GamingPatchSnapshot;
		baseline: GamingPatchSnapshot | null;
		/** Unique per explicit regeneration, so it creates a new history row. */
		nonce?: string;
	}): string {
		return createHash("sha256")
			.update(
				JSON.stringify({
					sourcePlugin: "gaming",
					provider: input.provider,
					providerAppId: input.appId,
					kind: input.kind,
					scopeKind: input.scopeKind,
					language: input.language.toLowerCase(),
					regeneration: input.nonce ?? null,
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
			scopeKind: payload.scopeKind,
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

/** Only these note types can scope a Brief/Summary. */
function normalizeScopeKind(value: unknown): GamingNoteKind | "all" {
	return value === "patch" || value === "announcement" || value === "external"
		? value
		: "all";
}

/**
 * Turn the Gaming-history game filter into a search term. A pasted Steam URL
 * (store or community) searches by its AppID; everything else is used as-is
 * (title, AppID or provider name).
 */
export function normalizeGameFilter(value: string): string {
	const trimmed = value.trim();
	const match =
		/(?:store\.steampowered\.com|steamcommunity\.com)\/app\/(\d+)/i.exec(
			trimmed,
		);
	return match?.[1] ?? trimmed;
}

/** Escape SQL LIKE wildcards so a typed `%` or `_` is a literal character. */
export function escapeLikePattern(value: string): string {
	return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Auth, rate-limit and availability failures must not be retried. */
function isRetryableGenerationError(err: unknown): boolean {
	if (!(err instanceof HttpException)) return true;
	const response = err.getResponse();
	const code =
		typeof response === "object" && response !== null
			? (response as { code?: unknown }).code
			: null;
	return !(
		code === "LLM_AUTH_FAILED" ||
		code === "LLM_RATE_LIMITED" ||
		code === "LLM_NOT_CONFIGURED" ||
		code === "LLM_KEY_MISSING" ||
		code === "LLM_KEY_UNDECRYPTABLE" ||
		code === "GAMING_LLM_UNAVAILABLE"
	);
}

/** Preserve structured engine errors; otherwise report a stable failure code. */
function toGenerationException(err: unknown): HttpException {
	if (err instanceof HttpException) return err;
	return new ServiceUnavailableException({
		code: "GAMING_INTELLIGENCE_FAILED",
		message:
			"The analysis could not be generated. Check the AI provider in Settings and try again.",
	});
}

function errorMessage(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}
