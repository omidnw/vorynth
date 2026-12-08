import { Injectable, Logger } from "@nestjs/common";
import type { LlmModelInfo } from "@vorynth/types";
import type {
	AnalyzeInput,
	GenerateInput,
	InsightDraft,
	LlmProvider,
} from "../llm-provider.js";
import { buildAnalyzePrompt } from "../prompts/analyze.prompt.js";
import { modelTags } from "./model-tags.js";
import { parseDraft, splitGeneratePrompt } from "./openai-provider.js";

interface OllamaChatMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

interface OllamaChatResponse {
	message?: { content?: string };
}

/**
 * Ollama provider — LOCAL and CLOUD (v1.8.1).
 *
 * Ollama has two modes (docs.ollama.com/cloud):
 * - local: your own Ollama server (`http://localhost:11434`), no API key.
 * - cloud: Ollama's hosted service (`https://ollama.com`) — big models without
 *   a local GPU. Requires an API key from ollama.com/settings/keys, sent as an
 *   `Authorization: Bearer` header.
 *
 * Both modes speak the SAME native protocol (`POST /api/chat`, non-streaming),
 * which is what this provider calls directly — no dependency needed. An
 * apiKey is optional: local inference sends none, cloud sends the bearer.
 *
 * Note: the LangChain integration (`@langchain/ollama`) is deliberately NOT
 * used here — the project's pnpm supply-chain policy (trustPolicy:
 * no-downgrade in pnpm-workspace.yaml) blocks adding it on chokidar@4.0.3, a
 * workspace-wide transitive dep. The native protocol is fully documented, so
 * the direct call is verified and dependency-free.
 */
@Injectable()
export class OllamaProvider implements LlmProvider {
	readonly kind = "ollama";
	private readonly logger = new Logger("OllamaProvider");
	private readonly baseUrl: string;
	private readonly model: string;
	private readonly apiKey?: string;

	constructor(opts: { baseUrl?: string; model?: string; apiKey?: string }) {
		this.baseUrl = normalizeOllamaBaseUrl(opts.baseUrl);
		this.model = opts.model ?? "llama3.2";
		this.apiKey = opts.apiKey;
	}

	/** One non-streaming `/api/chat` round trip (native Ollama protocol). */
	private async chat(
		messages: OllamaChatMessage[],
		timeoutMs = 120_000,
	): Promise<string> {
		const res = await fetch(`${this.baseUrl}/api/chat`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				// Cloud auth — a bearer header; local servers ignore it entirely.
				...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
			},
			body: JSON.stringify({
				model: this.model,
				messages,
				stream: false,
				// v1.8.5 — a bounded, generous completion budget so long JSON
				// analyses are not cut off by a small model default.
				options: { num_predict: 4096 },
			}),
			signal: AbortSignal.timeout(timeoutMs),
		});
		if (!res.ok) {
			const body = await res.text().catch(() => "");
			throw new Error(`Ollama ${res.status}: ${body.slice(0, 300)}`);
		}
		const data = (await res.json()) as OllamaChatResponse;
		const text = data.message?.content ?? "";
		if (!text) throw new Error("Ollama returned an empty response");
		return text;
	}

	/** Local/cloud model list from Ollama's native `/api/tags`. */
	async listModels(): Promise<LlmModelInfo[]> {
		const res = await fetch(`${this.baseUrl}/api/tags`, {
			headers: {
				accept: "application/json",
				...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
			},
			signal: AbortSignal.timeout(15_000),
		});
		if (!res.ok) throw new Error(`Ollama model list failed with ${res.status}`);
		const body = (await res.json()) as {
			models?: Array<{
				name?: string;
				size?: number;
				details?: {
					family?: string;
					parameter_size?: string;
					quantization_level?: string;
				};
			}>;
		};
		const origin = /ollama\.com/i.test(this.baseUrl) ? "cloud" : "local";
		return (body.models ?? [])
			.filter(
				(entry) => typeof entry.name === "string" && entry.name.length > 0,
			)
			.map((entry) => {
				const id = entry.name as string;
				const family = entry.details?.family;
				const size = entry.details?.parameter_size;
				return {
					id,
					label: id,
					description:
						[family, size, entry.details?.quantization_level]
							.filter(Boolean)
							.join(" · ") || null,
					textGeneration: true,
					tags: modelTags(id, [origin, ...(family ? [family] : [])]),
					contextWindow: null,
					maxOutputTokens: null,
					deprecated: false,
				};
			})
			.sort((a, b) => a.id.localeCompare(b.id));
	}

	async verify(): Promise<boolean> {
		try {
			const res = await this.chat([{ role: "user", content: "ping" }]);
			return Boolean(res);
		} catch (err) {
			this.logger.warn(
				`verify failed (is Ollama running?): ${(err as Error).message}`,
			);
			return false;
		}
	}

	async analyze(input: AnalyzeInput): Promise<InsightDraft> {
		const { system, user } = buildAnalyzePrompt(input);
		return parseDraft(
			await this.chat([
				{ role: "system", content: system },
				{ role: "user", content: user },
			]),
		);
	}

	async generate(input: GenerateInput): Promise<string> {
		const { system, user } = splitGeneratePrompt(input);
		return this.chat(
			[
				{ role: "system", content: system },
				{ role: "user", content: user },
			],
			input.timeoutMs,
		);
	}
}

/**
 * The native `/api/chat` endpoint is relative to the server ROOT — not the
 * OpenAI-style `/v1` path. Older Vorynth versions stored
 * `http://localhost:11434/v1` (ChatOpenAI compatibility); strip that suffix
 * (and any trailing slash) so stored rows keep working, defaulting to local.
 */
export function normalizeOllamaBaseUrl(baseUrl?: string): string {
	const trimmed = (baseUrl ?? "").trim();
	if (!trimmed) return "http://localhost:11434";
	return trimmed.replace(/\/v1\/?$/, "").replace(/\/+$/, "");
}
