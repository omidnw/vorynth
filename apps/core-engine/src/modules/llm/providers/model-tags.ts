import type { LlmModelInfo, LlmProviderKind } from "@vorynth/types";

/**
 * Model tags (v1.8.5) — presentation-only hints derived from the provider's
 * own model id/name. They never change which model is called; the picker uses
 * them so a reader can tell a vision/reasoning/embedding model apart.
 */
export function modelTags(id: string, extra: string[] = []): string[] {
	const lower = id.toLowerCase();
	const tags = new Set<string>(extra);
	if (
		/vision|gpt-4o|gpt-4\.1|gpt-5|gemini|claude|sonnet|opus|llava|qwen2\.5-vl/.test(
			lower,
		)
	) {
		tags.add("vision");
	}
	if (/reasoning|^o[1-9]|o3|o4|thinking|deepseek-r1|qwq/.test(lower)) {
		tags.add("reasoning");
	}
	if (/mini|nano|lite|flash|haiku|small|tiny|instant/.test(lower)) {
		tags.add("fast");
	}
	if (/pro|opus|large|ultra|max|\b70b\b|\b72b\b|\b405b\b/.test(lower)) {
		tags.add("large");
	}
	if (/preview|experimental|exp\b|alpha|beta/.test(lower)) {
		tags.add("preview");
	}
	if (/embed/.test(lower)) tags.add("embedding");
	if (/dall-e|image|flux|stable-diffusion|imagen/.test(lower)) {
		tags.add("image");
	}
	if (/whisper|tts|audio|speech/.test(lower)) tags.add("audio");
	if (/moderation/.test(lower)) tags.add("moderation");
	return [...tags].sort();
}

/** Whether an OpenAI-style model id can generate chat text. */
export function isTextGenerationModel(id: string): boolean {
	return !/embedding|whisper|tts|dall-e|image|moderation|transcribe|audio|realtime|search|computer-use|sora/.test(
		id.toLowerCase(),
	);
}

/** Curated OpenCode ids per plan, used when the live list endpoint fails. */
const OPENCODE_FALLBACK: Record<"zen" | "go", string[]> = {
	zen: [
		"glm-5.3",
		"kimi-k3",
		"claude-sonnet-5-5",
		"gpt-6.1-sol",
		"deepseek-v4.1-flash",
		"qwen3.8-max",
	],
	go: [
		"glm-5.4",
		"kimi-k3",
		"qwen3.8-max",
		"minimax-m4",
		"deepseek-v4.1-flash",
		"claude-haiku-5-5",
	],
};

/** Known, stable model ids used when the provider's list endpoint fails. */
export function fallbackModels(kind: LlmProviderKind): LlmModelInfo[] {
	const ids: Record<LlmProviderKind, string[]> = {
		gemini: [
			"gemini-2.5-flash",
			"gemini-2.5-pro",
			"gemini-2.0-flash",
			"gemini-2.0-flash-lite",
		],
		openai: ["gpt-4o-mini", "gpt-4o", "gpt-4.1", "o3-mini"],
		anthropic: [
			"claude-sonnet-4-5",
			"claude-haiku-4-5",
			"claude-opus-4-1",
			"claude-3-5-sonnet-latest",
		],
		ollama: ["llama3.2", "qwen2.5", "mistral", "gemma3"],
		opencode: OPENCODE_FALLBACK.zen,
	};
	return ids[kind].map((id) => ({
		id,
		label: id,
		description: null,
		textGeneration: true,
		tags: modelTags(id, kind === "ollama" ? ["local"] : []),
		contextWindow: null,
		maxOutputTokens: null,
		deprecated: false,
	}));
}

/** Plan-aware OpenCode fallback (v1.8.6). */
export function opencodeFallbackModels(plan: "zen" | "go"): LlmModelInfo[] {
	return OPENCODE_FALLBACK[plan].map((id) => ({
		id,
		label: id,
		description: null,
		textGeneration: true,
		tags: modelTags(id),
		contextWindow: null,
		maxOutputTokens: null,
		deprecated: false,
	}));
}
