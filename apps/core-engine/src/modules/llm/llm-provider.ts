import type { LlmModelInfo, OpenCodeUsage } from "@vorynth/types";

export type LlmProviderKind =
	| "gemini"
	| "openai"
	| "anthropic"
	| "ollama"
	// v1.8.6 — OpenCode Zen / Go (OpenAI-compatible endpoint).
	| "opencode";

/** Settings a concrete provider needs to be constructed. */
export interface ProviderConstructorOpts {
	apiKey?: string;
	model?: string;
	baseUrl?: string;
	/**
	 * v1.8.6 — reasoning effort ("low", "medium", "high", …). Undefined or
	 * "default" means send no effort field (the provider's own default).
	 */
	reasoningEffort?: string;
}

/** Provider-level usage snapshot (v1.8.6 — OpenCode Go allowance meters). */
export interface ProviderUsageSnapshot {
	/** "zen" | "go" for OpenCode; null for providers without metering. */
	plan: "zen" | "go" | null;
	meters: OpenCodeUsage | null;
	/** Why meters are unavailable (kept free of URLs/secrets). */
	error: string | null;
}

/**
 * Normalize a model response's content into plain text (v1.8.5).
 *
 * LangChain returns a string for most providers, but some models return an
 * array of content blocks. `String(content)` on that array produced
 * "[object Object]" and every JSON consumer failed with a generic error.
 */
export function extractModelText(content: unknown): string {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return content
			.map((part) => extractModelText(part))
			.join("")
			.trim();
	}
	if (content && typeof content === "object") {
		const record = content as { text?: unknown; content?: unknown };
		if (typeof record.text === "string") return record.text;
		if (record.content !== undefined) return extractModelText(record.content);
	}
	return "";
}

/**
 * LLM provider abstraction (project-details.md §24).
 *
 * Vorynth must not depend on a single AI provider — every provider
 * (Gemini, OpenAI, Anthropic, Ollama) implements this interface. The Analyzer
 * node calls whichever provider the user has configured.
 */
export interface LlmProvider {
	readonly kind: LlmProviderKind;

	/** Quick reachability check used by onboarding "verify connection". */
	verify(): Promise<boolean>;

	/**
	 * Live model catalog from the provider's own API (v1.8.5). Optional so a
	 * test double or an older provider can omit it; the settings picker then
	 * falls back to manual entry.
	 */
	listModels?(): Promise<LlmModelInfo[]>;

	/**
	 * Usage/allowance lookup (v1.8.6). Only OpenCode Go exposes metered
	 * allowance windows; every other provider omits this and the Usage panel
	 * shows nothing extra.
	 */
	usage?(): Promise<ProviderUsageSnapshot>;

	/**
	 * Generate an intelligence insight for one article's content.
	 *
	 * The prompt shape is fixed by Vorynth (summary / why it matters / impact /
	 * importance / recommended action) so every provider returns the same
	 * structure regardless of model quirks.
	 */
	analyze(input: AnalyzeInput): Promise<InsightDraft>;

	/**
	 * Free-form text generation (v1.1.0). Used by the Profile page to produce a
	 * behavior summary from history and to improve the user's custom
	 * instruction draft. Returns the raw model text — no JSON parsing, no fixed
	 * shape. Same rate-limiting and usage recording as `analyze`.
	 */
	generate(input: GenerateInput): Promise<string>;
}

export interface AnalyzeInput {
	articleContent: string;
	articleTitle: string;
	/** Language the insight must be generated in (independent of source). */
	outputLanguage: string;
	/**
	 * v1.8.0 — the story's source language. When it differs from
	 * `outputLanguage`, the SAME request also returns the analysis in that
	 * language (the insight's `original*` fields), so every insight carries
	 * both versions for bilingual display/export.
	 */
	sourceLanguage?: string;
	/** User's domain interests, to bias ranking/explanation. */
	topics?: string[];
}

/**
 * Pre-localization draft. The engine then localizes + assigns the final
 * `importanceTier` based on the score before persisting an `Insight`.
 * `original*` (v1.8.0) is the same analysis in the story's source language,
 * present when the source language differs from the output language.
 */
export interface InsightDraft {
	summary: string;
	significance: string;
	impact: string;
	recommendedAction: string;
	importanceScore: number; // 0..10
	category: string;
	originalSummary?: string;
	originalSignificance?: string;
	originalImpact?: string;
	originalRecommendedAction?: string;
	/**
	 * v1.8.1 — the source language the model detected when the story's source
	 * was UNTAGGED (auto-detect bilingual generation). Lets the engine drop the
	 * "original" when the article is already in the output language, so the UI
	 * never shows a misleading Original toggle for same-language content.
	 */
	sourceLanguage?: string;
}

/**
 * v1.8.1 — normalize a draft's bilingual originals against the output language.
 * With auto-detection (untagged sources) the model reports the detected source
 * language: when the article is already in the output language the "original"
 * would be the same language — drop it. Empty originals (the model returned
 * nothing) are dropped too. Returns the draft with those fields cleared.
 */
export function localizeOriginalDraft(
	draft: InsightDraft,
	outputLanguage: string,
): InsightDraft {
	const sameLang = Boolean(
		draft.sourceLanguage &&
		draft.sourceLanguage.toLowerCase() === outputLanguage.toLowerCase(),
	);
	const keep = (s: string | undefined): string | undefined =>
		s && s.trim() ? s : undefined;
	return {
		...draft,
		sourceLanguage: sameLang ? undefined : draft.sourceLanguage,
		originalSummary: sameLang ? undefined : keep(draft.originalSummary),
		originalSignificance: sameLang
			? undefined
			: keep(draft.originalSignificance),
		originalImpact: sameLang ? undefined : keep(draft.originalImpact),
		originalRecommendedAction: sameLang
			? undefined
			: keep(draft.originalRecommendedAction),
	};
}

/**
 * Input for free-form {@link LlmProvider.generate}. The prompt is split into a
 * system instruction and a user message so providers can map them onto their
 * native chat roles. `outputLanguage` is the BCP-47 code the response must be
 * written in; `customInstruction` (when present) is the user's profile
 * directive that should bias the tone/shape of the output.
 */
export interface GenerateInput {
	system: string;
	user: string;
	outputLanguage: string;
	customInstruction?: string;
	/**
	 * v1.8.5 — hard per-call timeout. Background Gaming analyses use a shorter
	 * bound so a slow provider can't hold a job open indefinitely.
	 */
	timeoutMs?: number;
}
