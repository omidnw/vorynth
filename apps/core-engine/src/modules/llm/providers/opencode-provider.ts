import { Injectable, Logger } from "@nestjs/common";
import { ChatOpenAI } from "@langchain/openai";
import { randomUUID } from "node:crypto";
import {
	type LlmModelInfo,
	type OpenCodeUsage,
	type OpenCodeUsageMeter,
	VORYNTH_VERSION,
} from "@vorynth/types";
import {
	extractModelText,
	type AnalyzeInput,
	type GenerateInput,
	type InsightDraft,
	type LlmProvider,
	type ProviderUsageSnapshot,
} from "../llm-provider.js";
import { buildAnalyzePrompt } from "../prompts/analyze.prompt.js";
import { modelTags } from "./model-tags.js";
import { invokeWithTimeout } from "./timeout.js";
import { parseDraft, splitGeneratePrompt } from "./openai-provider.js";

const ZEN_ROOT = "https://opencode.ai/inference";
const GO_ROOT = "https://opencode.ai/inference/go";

export type OpenCodePlan = "zen" | "go";

/** Reasoning efforts OpenCode documents across its catalog. */
const OPENCODE_EFFORTS = new Set([
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max",
]);

/**
 * OpenCode Zen / Go provider (v1.8.6).
 *
 * OpenCode serves every text model through an OpenAI-compatible Chat
 * Completions endpoint, so the same `ChatOpenAI` stack the OpenAI provider
 * uses is reused here. What differs is specific to OpenCode:
 *
 *   - Zen (`https://opencode.ai/inference`) is pay-as-you-go.
 *   - Go (`https://opencode.ai/inference/go`) is the subscription; its docs ask
 *     clients to identify themselves with their own User-Agent and a stable
 *     `x-opencode-session`, and it publishes allowance meters at `/v1/usage`.
 *   - The model catalog lives at `<root>/v1/models` (the chat base is
 *     `<root>/openai/v1`), and it reports context/output limits and reasoning
 *     efforts per model.
 *
 * The plan is inferred from the stored endpoint — the same way the Ollama
 * provider infers Local vs Cloud from its base URL.
 */
@Injectable()
export class OpenCodeProvider implements LlmProvider {
	readonly kind = "opencode";
	private readonly logger = new Logger("OpenCodeProvider");
	private readonly model: ChatOpenAI;
	private readonly apiKey: string;
	private readonly root: string;
	private readonly plan: OpenCodePlan;
	/** Stable per-provider session id for OpenCode's `x-opencode-session`. */
	private readonly sessionId = randomUUID();

	constructor(opts: {
		apiKey: string;
		model?: string;
		baseUrl?: string;
		reasoningEffort?: string;
	}) {
		this.apiKey = opts.apiKey;
		this.plan = openCodePlan(opts.baseUrl);
		this.root = openCodeRoot(opts.baseUrl);
		const effort = normalizeEffort(opts.reasoningEffort);
		this.model = new ChatOpenAI({
			// @langchain/openai v1 reads `apiKey`; the legacy `openAIApiKey`
			// field is not wired into ChatOpenAI and silently drops the key.
			apiKey: opts.apiKey,
			modelName: opts.model ?? "glm-5.3",
			temperature: 0,
			// v1.8.5 — avoid mid-JSON truncation on long analyses.
			maxTokens: 4096,
			configuration: {
				baseURL: `${this.root}/openai/v1`,
				defaultHeaders: this.headers(),
			},
			// ChatOpenAI only forwards reasoning effort for model ids it
			// recognises; OpenCode model ids (glm-5.3, kimi-k3) aren't in that
			// list, so pass the field through modelKwargs. "default" sends none.
			...(effort ? { modelKwargs: { reasoning_effort: effort } } : {}),
		});
	}

	private headers(): Record<string, string> {
		return {
			// Go asks clients to send their own user agent, not an SDK name.
			"User-Agent": `Vorynth/${VORYNTH_VERSION}`,
			// Stable session id per provider instance (Go routing/caching hint).
			"x-opencode-session": this.sessionId,
		};
	}

	/** Model catalog from the OpenCode inference list. */
	async listModels(): Promise<LlmModelInfo[]> {
		const res = await fetch(`${this.root}/v1/models`, {
			headers: {
				authorization: `Bearer ${this.apiKey}`,
				accept: "application/json",
				...this.headers(),
			},
			signal: AbortSignal.timeout(15_000),
		});
		if (!res.ok) {
			throw new Error(`OpenCode model list failed with ${res.status}`);
		}
		return mapOpenCodeModels(await res.json());
	}

	async verify(): Promise<boolean> {
		try {
			const res = await this.model.invoke("ping");
			return Boolean(res);
		} catch (err) {
			this.logger.warn(`verify failed: ${(err as Error).message}`);
			return false;
		}
	}

	async analyze(input: AnalyzeInput): Promise<InsightDraft> {
		const { system, user } = buildAnalyzePrompt(input);
		const res = await this.model.invoke([
			{ role: "system", content: system },
			{ role: "user", content: user },
		]);
		return parseDraft(extractModelText(res.content));
	}

	async generate(input: GenerateInput): Promise<string> {
		const { system, user } = splitGeneratePrompt(input);
		const res = await invokeWithTimeout(
			(signal) =>
				this.model.invoke(
					[
						{ role: "system", content: system },
						{ role: "user", content: user },
					],
					{ signal },
				),
			input.timeoutMs,
		);
		return extractModelText(res.content);
	}

	/**
	 * Go allowance meters. Zen is pay-as-you-go (no windows), so it returns an
	 * empty snapshot instead of calling the endpoint.
	 */
	async usage(): Promise<ProviderUsageSnapshot> {
		if (this.plan !== "go") {
			return { plan: "zen", meters: null, error: null };
		}
		try {
			const res = await fetch(`${this.root}/v1/usage`, {
				headers: {
					authorization: `Bearer ${this.apiKey}`,
					accept: "application/json",
					...this.headers(),
				},
				signal: AbortSignal.timeout(15_000),
			});
			if (!res.ok) {
				throw new Error(`OpenCode usage failed with ${res.status}`);
			}
			return {
				plan: "go",
				meters: normalizeOpenCodeUsage(await res.json()),
				error: null,
			};
		} catch (err) {
			this.logger.warn(`usage failed: ${(err as Error).message}`);
			return {
				plan: "go",
				meters: null,
				error: "unavailable",
			};
		}
	}
}

/** Which OpenCode endpoint a stored base URL points at. */
export function openCodePlan(baseUrl?: string): OpenCodePlan {
	return /\/inference\/go(?:\/|$)/i.test((baseUrl ?? "").trim()) ? "go" : "zen";
}

/** Canonical root for the plan (repairs a full endpoint or a missing URL). */
export function openCodeRoot(baseUrl?: string): string {
	const raw = (baseUrl ?? "").trim().replace(/\/+$/, "");
	if (!raw) return ZEN_ROOT;
	return openCodePlan(raw) === "go" ? GO_ROOT : ZEN_ROOT;
}

/** Normalize a configured effort; "default"/empty/garbage means "don't send". */
export function normalizeEffort(effort?: string): string | undefined {
	const value = (effort ?? "").trim().toLowerCase();
	return OPENCODE_EFFORTS.has(value) ? value : undefined;
}

interface OpenCodeModelEntry {
	id?: string;
	name?: string;
	type?: string;
	limit?: { context?: number; output?: number };
	capabilities?: {
		reasoning?: { supported?: boolean; effort?: unknown[] };
	};
	modalities?: { input?: unknown[] };
	cost?: { text?: { input?: { price?: number }; output?: { price?: number } } };
}

/** Map the OpenCode inference list into Vorynth's model shape. */
export function mapOpenCodeModels(body: unknown): LlmModelInfo[] {
	const data = (body as { data?: OpenCodeModelEntry[] } | null)?.data;
	const models: LlmModelInfo[] = [];
	for (const entry of data ?? []) {
		const id = String(entry.id ?? "").trim();
		if (!id) continue;

		const type = typeof entry.type === "string" ? entry.type : "chat";
		const textGeneration = type === "chat";
		const efforts = Array.isArray(entry.capabilities?.reasoning?.effort)
			? entry.capabilities.reasoning.effort.filter(
					(value): value is string =>
						typeof value === "string" && value.trim().length > 0,
				)
			: [];
		const reasoning =
			entry.capabilities?.reasoning?.supported === true || efforts.length > 0;

		const extra: string[] = [];
		if (reasoning) extra.push("reasoning");
		if (!textGeneration) extra.push(type);
		if ((entry.modalities?.input ?? []).some((m) => /image/i.test(String(m)))) {
			extra.push("vision");
		}
		if (isFreeModel(entry)) extra.push("free");
		// Keep the presentation-only heuristic's text/audio/etc. handling.
		const tags = modelTags(id, extra);
		if (!textGeneration && !tags.includes("non-text")) tags.push("non-text");

		models.push({
			id,
			label: entry.name?.trim() || id,
			description: efforts.length
				? `Reasoning effort: ${efforts.join(", ")}`
				: null,
			textGeneration,
			tags,
			contextWindow: positiveNumber(entry.limit?.context),
			maxOutputTokens: positiveNumber(entry.limit?.output),
			deprecated: false,
			reasoningEfforts: efforts,
		});
	}
	return models.sort(
		(a, b) =>
			Number(b.textGeneration) - Number(a.textGeneration) ||
			a.id.localeCompare(b.id),
	);
}

/** Normalize the Go `/v1/usage` response; null when the shape is unexpected. */
export function normalizeOpenCodeUsage(body: unknown): OpenCodeUsage | null {
	const usage = (
		body as {
			usage?: { rolling?: unknown; weekly?: unknown; monthly?: unknown };
		} | null
	)?.usage;
	if (!usage) return null;
	const rolling = meter(usage.rolling);
	const weekly = meter(usage.weekly);
	const monthly = meter(usage.monthly);
	if (!rolling || !weekly || !monthly) return null;
	return { rolling, weekly, monthly };
}

function meter(raw: unknown): OpenCodeUsageMeter | null {
	if (!raw || typeof raw !== "object") return null;
	const value = raw as {
		status?: unknown;
		percent?: unknown;
		resetsAt?: unknown;
	};
	if (typeof value.percent !== "number" || !Number.isFinite(value.percent)) {
		return null;
	}
	return {
		status: typeof value.status === "string" ? value.status : "ok",
		percent: Math.max(0, Math.min(100, value.percent)),
		resetsAt: typeof value.resetsAt === "string" ? value.resetsAt : "",
	};
}

function positiveNumber(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) && value > 0
		? value
		: null;
}

/** Zen free-tier chat models are only callable from inside OpenCode. */
function isFreeModel(entry: OpenCodeModelEntry): boolean {
	const text = entry.cost?.text;
	return text?.input?.price === 0 && text?.output?.price === 0;
}
