import { Injectable, Logger } from "@nestjs/common";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import type { LlmModelInfo } from "@vorynth/types";
import {
	extractModelText,
	type AnalyzeInput,
	type GenerateInput,
	type InsightDraft,
	type LlmProvider,
} from "../llm-provider.js";
import { buildAnalyzePrompt } from "../prompts/analyze.prompt.js";
import { invokeWithTimeout } from "./timeout.js";
import { modelTags } from "./model-tags.js";
import { parseDraft, splitGeneratePrompt } from "./openai-provider.js";

/**
 * Google Gemini provider.
 *
 * Wraps `@langchain/google-genai`. Same prompt shape as OpenAI so the output
 * structure is identical across providers.
 */
@Injectable()
export class GeminiProvider implements LlmProvider {
	readonly kind = "gemini";
	private readonly logger = new Logger("GeminiProvider");
	private readonly model: ChatGoogleGenerativeAI;
	private readonly apiKey: string;
	private readonly baseUrl = "https://generativelanguage.googleapis.com/v1beta";

	constructor(opts: { apiKey: string; model?: string }) {
		this.apiKey = opts.apiKey;
		this.model = new ChatGoogleGenerativeAI({
			apiKey: opts.apiKey,
			model: opts.model ?? "gemini-2.0-flash",
			temperature: 0,
			// v1.8.5 — long patch summaries were cut off by the model default,
			// returning truncated JSON. Ask for the full output budget.
			maxOutputTokens: 8192,
		});
	}

	/** Model catalog from Google's documented ListModels endpoint. */
	async listModels(): Promise<LlmModelInfo[]> {
		const url = new URL(`${this.baseUrl}/models`);
		url.searchParams.set("key", this.apiKey);
		url.searchParams.set("pageSize", "200");
		const res = await fetch(url.toString(), {
			headers: { accept: "application/json" },
			signal: AbortSignal.timeout(15_000),
		});
		if (!res.ok) {
			throw new Error(`Gemini model list failed with ${res.status}`);
		}
		const body = (await res.json()) as {
			models?: Array<{
				name?: string;
				displayName?: string;
				description?: string;
				inputTokenLimit?: number;
				outputTokenLimit?: number;
				supportedGenerationMethods?: string[];
			}>;
		};
		const models: LlmModelInfo[] = [];
		for (const entry of body.models ?? []) {
			const id = String(entry.name ?? "").replace(/^models\//, "");
			if (!id) continue;
			const methods = entry.supportedGenerationMethods ?? [];
			const textGeneration = methods.includes("generateContent");
			models.push({
				id,
				label: entry.displayName || id,
				description: entry.description ?? null,
				textGeneration,
				tags: modelTags(
					id,
					textGeneration
						? []
						: methods.includes("embedContent")
							? ["embedding"]
							: [],
				),
				contextWindow: entry.inputTokenLimit ?? null,
				maxOutputTokens: entry.outputTokenLimit ?? null,
				deprecated: /deprecated|legacy/i.test(entry.description ?? ""),
			});
		}
		return models.sort(
			(a, b) =>
				Number(b.textGeneration) - Number(a.textGeneration) ||
				a.id.localeCompare(b.id),
		);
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
		const text = extractModelText(res.content);
		return parseDraft(text);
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
}
