import {
	mapOpenCodeModels,
	normalizeEffort,
	normalizeOpenCodeUsage,
	openCodePlan,
	openCodeRoot,
} from "../../src/modules/llm/providers/opencode-provider.js";
import { createTestDb } from "../helpers/db.js";

/**
 * OpenCode Zen / Go provider (v1.8.6).
 *
 * These cover the pure pieces: endpoint/plan resolution, effort normalization,
 * catalog mapping and the Go allowance-meter shape. Network calls stay out of
 * the unit layer (the provider itself is exercised through the mocked LLM
 * harness).
 */
describe("OpenCode provider (v1.8.6)", () => {
	it("infers Zen vs Go from the stored endpoint", () => {
		expect(openCodePlan(undefined)).toBe("zen");
		expect(openCodePlan("https://opencode.ai/inference")).toBe("zen");
		expect(openCodePlan("https://opencode.ai/inference/go")).toBe("go");
		expect(openCodePlan("https://opencode.ai/inference/go/")).toBe("go");
		// A full chat endpoint still resolves to canonical roots.
		expect(openCodeRoot("https://opencode.ai/inference/go/openai/v1")).toBe(
			"https://opencode.ai/inference/go",
		);
		expect(openCodeRoot(undefined)).toBe("https://opencode.ai/inference");
	});

	it("treats default/empty/unknown effort as 'send nothing'", () => {
		expect(normalizeEffort(undefined)).toBeUndefined();
		expect(normalizeEffort("default")).toBeUndefined();
		expect(normalizeEffort("")).toBeUndefined();
		expect(normalizeEffort("nonsense")).toBeUndefined();
		expect(normalizeEffort("high")).toBe("high");
		expect(normalizeEffort("XHIGH")).toBe("xhigh");
	});

	it("maps the inference list into Vorynth's model shape", () => {
		const models = mapOpenCodeModels({
			data: [
				{
					id: "glm-5.3",
					name: "GLM 5.3",
					type: "chat",
					limit: { context: 200_000, output: 128_000 },
					capabilities: {
						reasoning: { supported: true, effort: ["low", "high"] },
					},
					modalities: { input: ["text", "image/png"] },
					cost: { text: { input: { price: 0 }, output: { price: 0 } } },
				},
				{ id: "text-embedding-3-small", type: "embedding" },
			],
		});

		expect(models[0]).toMatchObject({
			id: "glm-5.3",
			label: "GLM 5.3",
			textGeneration: true,
			contextWindow: 200_000,
			maxOutputTokens: 128_000,
			reasoningEfforts: ["low", "high"],
		});
		expect(models[0]?.tags).toEqual(
			expect.arrayContaining(["reasoning", "vision", "free"]),
		);

		const embedding = models.find((m) => m.id === "text-embedding-3-small");
		expect(embedding?.textGeneration).toBe(false);
		expect(embedding?.tags).toEqual(
			expect.arrayContaining(["embedding", "non-text"]),
		);
		// Text models sort before non-text ones.
		expect(models[0]?.id).toBe("glm-5.3");
	});

	it("normalizes Go allowance meters and clamps percent", () => {
		const usage = normalizeOpenCodeUsage({
			usage: {
				rolling: {
					status: "ok",
					percent: 30,
					resetsAt: "2026-11-21T15:00:00.000Z",
				},
				weekly: {
					status: "rate-limited",
					percent: 120,
					resetsAt: "2026-11-23T00:00:00.000Z",
				},
				monthly: {
					status: "ok",
					percent: -5,
					resetsAt: "2026-12-01T00:00:00.000Z",
				},
			},
		});
		expect(usage?.rolling.percent).toBe(30);
		expect(usage?.weekly.percent).toBe(100);
		expect(usage?.monthly.percent).toBe(0);
		expect(normalizeOpenCodeUsage({})).toBeNull();
	});

	it("migrates llm_providers with the reasoning_effort column", () => {
		const db = createTestDb();
		try {
			const columns = db.service.rawDb
				.prepare("PRAGMA table_info(llm_providers)")
				.all() as Array<{ name: string }>;
			expect(columns.map((column) => column.name)).toContain(
				"reasoning_effort",
			);
		} finally {
			db.close();
		}
	});
});
