import type { GamingIntelligenceService } from "../../src/modules/gaming/gaming-intelligence.service.js";
import { registerGamingJobRunner } from "../../src/modules/gaming/gaming-jobs.js";
import { getJobRunner } from "../../src/modules/jobs/jobs.runners.js";

/**
 * Gaming job progress message (v1.8.6).
 *
 * The reader must see what the engine is actually doing, not a decorative
 * timer. Each real service stage is rendered in parentheses after the phase
 * prefix, so "Asking the AI for a compare…" is followed by the current step.
 */
describe("gaming job progress message (v1.8.6)", () => {
	it("shows the real stage in parentheses next to the phase", async () => {
		const fake = {
			generate: async (
				_appId: string,
				_input: unknown,
				_provider: string | undefined,
				onProgress?: (progress: {
					phase: "preparing" | "asking";
					stage: string;
					fraction: number;
				}) => void,
			) => {
				onProgress?.({
					phase: "preparing",
					stage: "checking for a saved analysis",
					fraction: 0.3,
				});
				onProgress?.({
					phase: "asking",
					stage: "sending both patch notes to the AI",
					fraction: 0.5,
				});
				onProgress?.({
					phase: "asking",
					stage: "checking the AI's answer against the notes",
					fraction: 0.8,
				});
				onProgress?.({
					phase: "asking",
					stage: "saving the analysis",
					fraction: 0.95,
				});
				return { id: "rec-1", gameTitle: "Muse Dash", kind: "compare" };
			},
		} as unknown as GamingIntelligenceService;

		registerGamingJobRunner(fake);
		const factory = getJobRunner("gaming");
		expect(factory).toBeDefined();
		const def = factory?.({
			appId: "774171",
			provider: "steam",
			kind: "compare",
			noteKind: "all",
		});
		expect(def).toBeDefined();

		const messages: string[] = [];
		await def?.run({
			jobId: "job-1",
			update: (patch) => {
				if (patch.message) messages.push(patch.message);
			},
			throwIfCanceled: () => {},
			resumeFrom: 0,
		});

		expect(messages).toContain(
			"Preparing the compare… (checking for a saved analysis)",
		);
		expect(messages).toContain(
			"Asking the AI for a compare… (sending both patch notes to the AI)",
		);
		expect(messages).toContain(
			"Asking the AI for a compare… (checking the AI's answer against the notes)",
		);
		expect(messages).toContain(
			"Asking the AI for a compare… (saving the analysis)",
		);
	});
});
