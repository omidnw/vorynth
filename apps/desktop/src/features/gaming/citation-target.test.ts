import { describe, expect, it } from "vitest";
import {
	citationReaderHref,
	findQuoteOccurrences,
	resolveCitationTarget,
} from "@/features/gaming/citation-target.js";
import type {
	GamingCitation,
	GamingIntelligenceRecord,
	GamingNote,
	GamingPatchSnapshot,
} from "@vorynth/types";

/**
 * Exact-passage resolution (v1.8.4). Pure fixtures only: the resolver receives a
 * stored record and the current cached notes. It must never guess a passage.
 */

const LATEST_CONTENT =
	"Alpha. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.";
const EARLIER_CONTENT = "Damage was 18. Cooldown was 12s.";

function note(id: string, title: string, contentText: string): GamingNote {
	return {
		id,
		provider: "steam",
		appId: "774171",
		providerItemId: id.split(":")[1] ?? id,
		title,
		url: `https://store.steampowered.com/news/app/774171/view/${id}`,
		author: null,
		feedName: "steam_community_announcements",
		feedType: 1,
		tags: ["patchnotes"],
		kind: "patch",
		publishedAt: Date.UTC(2026, 2, 1),
		contentText,
		images: [],
		sourceLabel: "Community Announcements",
		fetchedAt: 3,
	};
}

function snapshot(
	source: GamingNote,
	role: "latest" | "baseline",
): GamingPatchSnapshot {
	return {
		id: source.id,
		title: source.title,
		url: source.url,
		publishedAt: source.publishedAt,
		sourceLabel: source.sourceLabel,
		kind: "patch",
		contentText: source.contentText,
		contentHash: `hash-${source.id}`,
		role,
	};
}

function citation(
	n: number,
	source: GamingNote,
	role: "latest" | "baseline",
	quote: string,
	occurrence = 0,
): GamingCitation {
	const occurrences = findQuoteOccurrences(source.contentText, quote);
	const chosen = occurrences[occurrence];
	return {
		n,
		noteId: source.id,
		title: source.title,
		url: source.url,
		publishedAt: source.publishedAt,
		sourceLabel: source.sourceLabel,
		kind: "patch",
		role,
		anchor: chosen
			? {
					quote: source.contentText.slice(chosen.start, chosen.end),
					contentHash: `hash-${source.id}`,
					occurrence,
					before: source.contentText.slice(
						Math.max(0, chosen.start - 40),
						chosen.start,
					),
					after: source.contentText.slice(
						chosen.end,
						Math.min(source.contentText.length, chosen.end + 40),
					),
				}
			: null,
	};
}

function makeRecord(
	latest: GamingNote,
	earlier: GamingNote,
): GamingIntelligenceRecord {
	const latestSnapshot = snapshot(latest, "latest");
	const earlierSnapshot = snapshot(earlier, "baseline");
	return {
		id: "record-1",
		sourcePlugin: "gaming",
		provider: "steam",
		providerAppId: "774171",
		gameTitle: "Muse Dash",
		kind: "compare",
		language: "en",
		inputHash: "hash-record",
		latest: latestSnapshot,
		baseline: earlierSnapshot,
		payload: {
			kind: "compare",
			headline: "Damage is up [1][2].",
			summary: "Damage rose from 18 to 24 [1][2].",
			points: [],
			changes: [],
			implications: [],
			fixes: [],
			citations: [
				citation(1, latest, "latest", "Damage increased from 20 to 24."),
				citation(2, earlier, "baseline", "Damage was 18."),
			],
			sources: [latestSnapshot, earlierSnapshot],
			comparison: {
				latestNoteId: latest.id,
				baselineNoteId: earlier.id,
				latestPublishedAt: latest.publishedAt,
				baselinePublishedAt: earlier.publishedAt,
			},
			language: "en",
			generatedAt: Date.UTC(2026, 2, 2),
			aiGenerated: true,
		},
		tokensUsed: 30,
		createdAt: Date.UTC(2026, 2, 2),
		updatedAt: Date.UTC(2026, 2, 2),
	};
}

const LATEST = note("steam:gid-3", "Muse Dash 3.2", LATEST_CONTENT);
const EARLIER = note("steam:gid-2", "Muse Dash 3.1", EARLIER_CONTENT);
const RECORD = makeRecord(LATEST, EARLIER);

function resolve(
	overrides: Partial<Parameters<typeof resolveCitationTarget>[0]> = {},
) {
	return resolveCitationTarget({
		record: RECORD,
		recordId: RECORD.id,
		provider: "steam",
		appId: "774171",
		noteId: LATEST.id,
		cite: 1,
		notes: [LATEST, EARLIER],
		nonce: "1",
		...overrides,
	});
}

describe("citation-target — verified passage", () => {
	it("resolves the exact latest passage and exposes its range", () => {
		const target = resolve();
		expect(target.status).toBe("ready");
		if (target.status !== "ready") return;
		expect(target.noteId).toBe(LATEST.id);
		expect(target.quote).toBe("Damage increased from 20 to 24.");
		expect(LATEST.contentText.slice(target.start, target.end)).toBe(
			target.quote,
		);
		expect(target.nonce).toBe("1");
	});

	it("targets the baseline patch independently in a comparison", () => {
		const target = resolve({ noteId: EARLIER.id, cite: 2 });
		expect(target.status).toBe("ready");
		if (target.status !== "ready") return;
		expect(target.noteId).toBe(EARLIER.id);
		expect(target.quote).toBe("Damage was 18.");
		expect(EARLIER.contentText.slice(target.start, target.end)).toBe(
			target.quote,
		);
	});

	it("resolves a repeated phrase to the stored occurrence", () => {
		const repeated = note(
			"steam:gid-3",
			"Muse Dash 3.2",
			"Damage increased from 20 to 24. Mid. Damage increased from 20 to 24.",
		);
		const record = makeRecord(repeated, EARLIER);
		const quote = "Damage increased from 20 to 24.";
		const chosen = findQuoteOccurrences(repeated.contentText, quote)[1]!;
		const original = record.payload.citations[0]!;
		record.payload.citations[0] = {
			...original,
			anchor: {
				quote,
				contentHash: `hash-${repeated.id}`,
				occurrence: 1,
				before: repeated.contentText.slice(
					Math.max(0, chosen.start - 40),
					chosen.start,
				),
				after: repeated.contentText.slice(
					chosen.end,
					Math.min(repeated.contentText.length, chosen.end + 40),
				),
			},
		};
		const target = resolveCitationTarget({
			record,
			recordId: record.id,
			provider: "steam",
			appId: "774171",
			noteId: repeated.id,
			cite: 1,
			notes: [repeated, EARLIER],
			nonce: "2",
		});
		expect(target.status).toBe("ready");
		if (target.status !== "ready") return;
		expect(target.start).toBe(chosen.start);
		expect(target.quote).toBe(quote);
	});
});

describe("citation-target — safe fallbacks", () => {
	it("rejects a different game/provider identity", () => {
		expect(resolve({ provider: "gog" })).toMatchObject({
			status: "fallback",
			reason: "wrong-identity",
		});
		expect(resolve({ appId: "999" })).toMatchObject({
			status: "fallback",
			reason: "wrong-identity",
		});
	});

	it("rejects a tampered note id", () => {
		expect(resolve({ noteId: EARLIER.id, cite: 1 })).toMatchObject({
			status: "fallback",
			reason: "wrong-identity",
		});
	});

	it("reports a missing note and a missing record", () => {
		expect(resolve({ notes: [] })).toMatchObject({
			status: "fallback",
			reason: "missing-note",
		});
		expect(resolve({ record: null })).toMatchObject({
			status: "fallback",
			reason: "missing-record",
		});
	});

	it("reports edited cached text instead of highlighting it", () => {
		const edited = note(
			"steam:gid-3",
			"Muse Dash 3.2",
			"Alpha. Damage increased from 20 to 25. Cooldown reduced from 12s to 10s.",
		);
		expect(resolve({ notes: [edited, EARLIER] })).toMatchObject({
			status: "fallback",
			reason: "edited-note",
		});
	});

	it("reports a missing anchor and an ambiguous anchor", () => {
		const noAnchor: GamingIntelligenceRecord = {
			...RECORD,
			payload: {
				...RECORD.payload,
				citations: RECORD.payload.citations.map((item) =>
					item.n === 1 ? { ...item, anchor: null } : item,
				),
			},
		};
		expect(resolve({ record: noAnchor })).toMatchObject({
			status: "fallback",
			reason: "missing-anchor",
		});

		const ambiguous: GamingIntelligenceRecord = {
			...RECORD,
			payload: {
				...RECORD.payload,
				citations: RECORD.payload.citations.map((item) =>
					item.n === 1
						? {
								...item,
								anchor: item.anchor ? { ...item.anchor, occurrence: 99 } : null,
							}
						: item,
				),
			},
		};
		expect(resolve({ record: ambiguous })).toMatchObject({
			status: "fallback",
			reason: "ambiguous-anchor",
		});
	});

	it("reports a missing stored snapshot", () => {
		const noSnapshot: GamingIntelligenceRecord = {
			...RECORD,
			payload: {
				...RECORD.payload,
				sources: RECORD.payload.sources.filter(
					(source) => source.id !== LATEST.id,
				),
			},
		};
		expect(resolve({ record: noSnapshot })).toMatchObject({
			status: "fallback",
			reason: "missing-snapshot",
		});
	});
});

describe("citationReaderHref", () => {
	it("carries only trusted ids and a repeat-click nonce", () => {
		const href = citationReaderHref({
			provider: "steam",
			appId: "774171",
			noteId: "steam:gid-3",
			recordId: "record-1",
			n: 1,
			nonce: 42,
		});
		const url = new URL(href, "http://local");
		expect(url.pathname).toBe("/gaming");
		expect(url.searchParams.get("game")).toBe("774171");
		expect(url.searchParams.get("provider")).toBe("steam");
		expect(url.searchParams.get("note")).toBe("steam:gid-3");
		expect(url.searchParams.get("record")).toBe("record-1");
		expect(url.searchParams.get("cite")).toBe("1");
		expect(url.searchParams.get("nonce")).toBe("42");
		expect(href).not.toContain("http");
	});
});
