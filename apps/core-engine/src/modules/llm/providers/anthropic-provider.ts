import { Injectable, Logger } from "@nestjs/common";
import { ChatAnthropic } from "@langchain/anthropic";
import type { LlmModelInfo } from "@vorynth/types";
import {
	extractModelText,
	type AnalyzeInput,
	type GenerateInput,
	type InsightDraft,
	type LlmProvider,
} from "../llm-provider.js";
import { buildAnalyzePrompt } from "../prompts/analyze.prompt.js";
import { modelTags } from "./model-tags.js";
import { invokeWithTimeout } from "./timeout.js";
import { parseDraft, splitGeneratePrompt } from "./openai-provider.js";

/**
 * Anthropic (Claude) provider. Wraps `@langchain/anthropic`. Same prompt shape
 * as the other providers.
 */
@Injectable()
export class AnthropicProvider implements LlmProvider {
	readonly kind = "anthropic";
	private readonly logger = new Logger("AnthropicProvider");
	private readonly model: ChatAnthropic;
	private readonly apiKey: string;

	constructor(opts: { apiKey: string; model?: string }) {
		this.apiKey = opts.apiKey;
		this.model = new ChatAnthropic({
			anthropicApiKey: opts.apiKey,
			model: opts.model ?? "claude-3-5-sonnet-latest",
			temperature: 0,
			// v1.8.5 — avoid mid-JSON truncation on long analyses.
			maxTokens: 4096,
		});
	}

	/** Model catalog from Anthropic's documented `/v1/models` endpoint. */
	async listModels(): Promise<LlmModelInfo[]> {
		const res = await fetch("https://api.anthropic.com/v1/models?limit=100", {
			headers: {
				"x-api-key": this.apiKey,
				"anthropic-version": "2023-06-01",
				accept: "application/json",
			},
			signal: AbortSignal.timeout(15_000),
		});
		if (!res.ok) {
			throw new Error(`Anthropic model list failed with ${res.status}`);
		}
		const body = (await res.json()) as {
			data?: Array<{
				id?: string;
				display_name?: string;
				created_at?: string;
			}>;
		};
		return (body.data ?? [])
			.filter((entry) => typeof entry.id === "string" && entry.id.length > 0)
			.map((entry) => ({
				id: entry.id as string,
				label: entry.display_name || (entry.id as string),
				description: null,
				textGeneration: true,
				tags: modelTags(entry.id as string),
				contextWindow: null,
				maxOutputTokens: null,
				deprecated: false,
			}))
			.sort((a, b) => a.id.localeCompare(b.id));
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
