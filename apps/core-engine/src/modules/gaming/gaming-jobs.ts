import { HttpException } from "@nestjs/common";
import type { GamingIntelligenceKind, GamingNoteKind } from "@vorynth/types";
import { registerJobRunner } from "../jobs/jobs.runners.js";
import type { GamingIntelligenceService } from "./gaming-intelligence.service.js";

/**
 * Gaming intelligence background job (v1.8.5).
 *
 * Brief / Summary / Compare now run as visible, cancelable-on-navigate jobs so
 * a slow provider can never leave the reader page hanging, and the result is
 * stored exactly as before (`gaming_intelligence`, with the same cache key).
 * The job result carries the record id; the UI reopens the stored analysis.
 */

export interface GamingJobInput {
	appId?: string;
	provider?: string;
	kind?: GamingIntelligenceKind;
	latestNoteId?: string;
	baselineNoteId?: string;
	noteKind?: GamingNoteKind | "all";
	regenerate?: boolean;
}

const LABELS: Record<GamingIntelligenceKind, string> = {
	brief: "Gaming brief",
	summary: "Gaming summary",
	compare: "Gaming patch comparison",
};

export function registerGamingJobRunner(
	intelligence: GamingIntelligenceService,
): void {
	registerJobRunner("gaming", (rawInput) => {
		const input = (rawInput ?? {}) as GamingJobInput;
		const kind: GamingIntelligenceKind =
			input.kind === "summary" || input.kind === "compare"
				? input.kind
				: "brief";
		return {
			label: LABELS[kind],
			run: async ({ update }) => {
				update({ message: "Reading cached notes…", fraction: 0.15 });
				try {
					// The service emits real sub-steps (cache check, sending the
					// notes, verifying the answer, saving). Show each one in
					// parentheses after the phase prefix so the reader can see
					// what is actually happening, not a decorative timer.
					const prefix = (phase: "preparing" | "asking") =>
						phase === "asking"
							? `Asking the AI for a ${kind}…`
							: `Preparing the ${kind}…`;
					const record = await intelligence.generate(
						input.appId ?? "",
						{
							kind,
							latestNoteId: input.latestNoteId,
							baselineNoteId: input.baselineNoteId,
							noteKind: input.noteKind,
							regenerate: input.regenerate,
						},
						input.provider,
						(progress) => {
							update({
								message: `${prefix(progress.phase)} (${progress.stage})`,
								fraction: progress.fraction,
							});
						},
					);
					update({ message: "Done", fraction: 1 });
					return {
						recordId: record.id,
						gameTitle: record.gameTitle,
						kind: record.kind,
					};
				} catch (err) {
					// Jobs persist `error` as a plain string. Store the stable engine
					// code so the UI can localize it, and keep the human message for
					// logs when no code exists.
					throw new Error(jobErrorCode(err), { cause: err });
				}
			},
		};
	});
}

/** Extract the structured code (or a clear message) from a failed generation. */
function jobErrorCode(err: unknown): string {
	if (err instanceof HttpException) {
		const response = err.getResponse();
		if (typeof response === "object" && response !== null) {
			const code = (response as { code?: unknown }).code;
			if (typeof code === "string" && code.trim()) return code.trim();
		}
		if (typeof response === "string" && response.trim()) {
			return response.trim().slice(0, 200);
		}
	}
	return "GAMING_INTELLIGENCE_FAILED";
}
