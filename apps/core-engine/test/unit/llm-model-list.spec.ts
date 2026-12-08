import { GeminiProvider } from "../../src/modules/llm/providers/gemini-provider.js";
import { OpenAiProvider } from "../../src/modules/llm/providers/openai-provider.js";
import { AnthropicProvider } from "../../src/modules/llm/providers/anthropic-provider.js";
import { OllamaProvider } from "../../src/modules/llm/providers/ollama-provider.js";
import { fallbackModels } from "../../src/modules/llm/providers/model-tags.js";

/**
 * Provider model catalogs (v1.8.5) — synthetic HTTP only. Proves the picker
 * receives ids, text-generation flags and provider tags without any real key.
 */

const originalFetch = global.fetch;

afterEach(() => {
	global.fetch = originalFetch;
	jest.restoreAllMocks();
});

function stubFetch(body: unknown, status = 200): jest.Mock {
	const mock = jest.fn(
		async () => new Response(JSON.stringify(body), { status }),
	);
	global.fetch = mock as unknown as typeof fetch;
	return mock;
}

describe("provider model catalogs", () => {
	it("maps Gemini ListModels, keeping text and embedding models apart", async () => {
		stubFetch({
			models: [
				{
					name: "models/gemini-2.5-flash",
					displayName: "Gemini 2.5 Flash",
					description: "Fast multimodal model",
					inputTokenLimit: 1048576,
					outputTokenLimit: 65536,
					supportedGenerationMethods: ["generateContent", "countTokens"],
				},
				{
					name: "models/text-embedding-004",
					displayName: "Embedding 004",
					supportedGenerationMethods: ["embedContent"],
				},
			],
		});
		const provider = new GeminiProvider({ apiKey: "synthetic-key" });
		const models = await provider.listModels();
		expect(models.map((m) => m.id)).toEqual([
			"gemini-2.5-flash",
			"text-embedding-004",
		]);
		expect(models[0]).toMatchObject({
			textGeneration: true,
			contextWindow: 1048576,
			maxOutputTokens: 65536,
			tags: expect.arrayContaining(["fast", "vision"]),
		});
		expect(models[1]?.textGeneration).toBe(false);
		expect(models[1]?.tags).toContain("embedding");
	});

	it("maps OpenAI models and marks non-text endpoints", async () => {
		stubFetch({
			data: [
				{ id: "gpt-4o-mini", owned_by: "openai" },
				{ id: "text-embedding-3-small", owned_by: "openai" },
				{ id: "whisper-1", owned_by: "openai" },
			],
		});
		const provider = new OpenAiProvider({ apiKey: "synthetic-key" });
		const models = await provider.listModels();
		const byId = new Map(models.map((m) => [m.id, m]));
		expect(byId.get("gpt-4o-mini")?.textGeneration).toBe(true);
		expect(byId.get("gpt-4o-mini")?.tags).toEqual(
			expect.arrayContaining(["fast", "vision"]),
		);
		expect(byId.get("text-embedding-3-small")?.textGeneration).toBe(false);
		expect(byId.get("whisper-1")?.textGeneration).toBe(false);
	});

	it("reads Anthropic's model list with the documented headers", async () => {
		const mock = stubFetch({
			data: [
				{ id: "claude-sonnet-4-5", display_name: "Claude Sonnet 4.5" },
				{ id: "claude-haiku-4-5", display_name: "Claude Haiku 4.5" },
			],
		});
		const provider = new AnthropicProvider({ apiKey: "synthetic-key" });
		const models = await provider.listModels();
		expect(models).toHaveLength(2);
		expect(models[0]?.textGeneration).toBe(true);
		const headers = (mock.mock.calls[0]?.[1] as RequestInit)?.headers;
		expect(headers).toMatchObject({
			"x-api-key": "synthetic-key",
			"anthropic-version": "2023-06-01",
		});
	});

	it("tags Ollama cloud models with their origin", async () => {
		stubFetch({
			models: [
				{
					name: "llama3.2",
					details: {
						family: "llama",
						parameter_size: "3B",
						quantization_level: "Q4_K_M",
					},
				},
			],
		});
		const provider = new OllamaProvider({
			baseUrl: "https://ollama.com",
			model: "llama3.2",
		});
		const models = await provider.listModels();
		expect(models[0]?.id).toBe("llama3.2");
		expect(models[0]?.tags).toEqual(expect.arrayContaining(["cloud", "llama"]));
	});

	it("offers stable fallback ids for manual entry", () => {
		expect(fallbackModels("gemini").length).toBeGreaterThan(0);
		expect(fallbackModels("gemini")[0]).toMatchObject({
			textGeneration: true,
		});
	});
});
