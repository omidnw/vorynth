import type {
	GamingCitation,
	GamingIntelligenceRecord,
	GamingNote,
	GamingPatchSnapshot,
} from "@vorynth/types";

/**
 * Resolve a Gaming citation to an exact passage in the currently cached note.
 *
 * Trust boundaries: the click carries only trusted ids (record, note, citation
 * number). The stored record supplies the verified anchor and the exact
 * snapshot used at generation time; the current cached note must match that
 * snapshot before anything is highlighted. AI-provided URLs/HTML are never
 * used to pick a target, and a repeated/ambiguous/edited/missing passage
 * degrades to an explicit fallback instead of guessing.
 */

export type CitationFallbackReason =
	| "missing-record"
	| "wrong-identity"
	| "missing-citation"
	| "missing-note"
	| "missing-snapshot"
	| "edited-note"
	| "missing-anchor"
	| "ambiguous-anchor";

export interface CitationTargetReady {
	status: "ready";
	recordId: string;
	noteId: string;
	citation: GamingCitation;
	snapshot: GamingPatchSnapshot;
	start: number;
	end: number;
	quote: string;
	nonce: string;
}

export interface CitationTargetFallback {
	status: "fallback";
	reason: CitationFallbackReason;
	recordId: string;
	noteId: string;
	citation: GamingCitation | null;
	snapshot: GamingPatchSnapshot | null;
}

export interface CitationTargetLoading {
	status: "loading";
}

export type CitationTarget =
	CitationTargetLoading | CitationTargetReady | CitationTargetFallback;

export interface ResolveCitationInput {
	record: GamingIntelligenceRecord | null;
	recordId: string;
	provider: string;
	appId: string;
	noteId: string;
	cite: number;
	notes: GamingNote[] | undefined;
	nonce: string;
}

export function resolveCitationTarget(
	input: ResolveCitationInput,
): CitationTarget {
	if (!input.record) {
		return fallback("missing-record", input);
	}
	if (
		input.record.provider !== input.provider ||
		input.record.providerAppId !== input.appId
	) {
		return fallback("wrong-identity", input, null, null);
	}
	const citation =
		input.record.payload.citations.find((item) => item.n === input.cite) ??
		null;
	if (!citation) {
		return fallback("missing-citation", input, null, null);
	}
	if (citation.noteId !== input.noteId) {
		return fallback("wrong-identity", input, citation, null);
	}
	const snapshot =
		input.record.payload.sources.find((item) => item.id === input.noteId) ??
		null;
	if (!snapshot) {
		return fallback("missing-snapshot", input, citation, null);
	}
	const note = input.notes?.find((item) => item.id === input.noteId) ?? null;
	if (!note) {
		return fallback("missing-note", input, citation, snapshot);
	}
	if (note.provider !== input.provider || note.appId !== input.appId) {
		return fallback("wrong-identity", input, citation, snapshot);
	}
	// Any edit to the sanitized cached text invalidates the verified passage.
	if (note.contentText !== snapshot.contentText) {
		return fallback("edited-note", input, citation, snapshot);
	}
	const anchor = citation.anchor;
	if (!anchor) {
		return fallback("missing-anchor", input, citation, snapshot);
	}
	const occurrences = findQuoteOccurrences(note.contentText, anchor.quote);
	const chosen = occurrences[anchor.occurrence];
	if (!chosen) {
		return fallback("ambiguous-anchor", input, citation, snapshot);
	}
	const before = note.contentText.slice(
		Math.max(0, chosen.start - 40),
		chosen.start,
	);
	const after = note.contentText.slice(
		chosen.end,
		Math.min(note.contentText.length, chosen.end + 40),
	);
	if (
		normalizeSpace(before) !== normalizeSpace(anchor.before) ||
		normalizeSpace(after) !== normalizeSpace(anchor.after)
	) {
		return fallback("ambiguous-anchor", input, citation, snapshot);
	}
	return {
		status: "ready",
		recordId: input.recordId,
		noteId: input.noteId,
		citation,
		snapshot,
		start: chosen.start,
		end: chosen.end,
		quote: note.contentText.slice(chosen.start, chosen.end),
		nonce: input.nonce,
	};
}

function fallback(
	reason: CitationFallbackReason,
	input: ResolveCitationInput,
	citation: GamingCitation | null = null,
	snapshot: GamingPatchSnapshot | null = null,
): CitationTargetFallback {
	return {
		status: "fallback",
		reason,
		recordId: input.recordId,
		noteId: input.noteId,
		citation,
		snapshot,
	};
}

/** Reader URL for a citation — trusted ids only, plus a repeat-click nonce. */
export function citationReaderHref(input: {
	provider: string;
	appId: string;
	noteId: string;
	recordId: string;
	n: number;
	nonce?: number;
}): string {
	const params = new URLSearchParams({
		game: input.appId,
		provider: input.provider,
		note: input.noteId,
		record: input.recordId,
		cite: String(input.n),
		nonce: String(input.nonce ?? Date.now()),
	});
	return `/gaming?${params.toString()}`;
}

interface Occurrence {
	start: number;
	end: number;
}

/** Exact occurrences, with a whitespace/case-normalized fallback. */
export function findQuoteOccurrences(
	content: string,
	quote: string,
): Occurrence[] {
	const needle = quote.trim();
	if (!needle) return [];
	const exact = findAllExact(content, needle);
	if (exact.length > 0) return exact;

	const normalized = normalizeWithMap(content);
	const normalizedNeedle = normalizeSpace(needle).toLowerCase();
	if (!normalizedNeedle) return [];
	const out: Occurrence[] = [];
	let from = 0;
	while (from <= normalized.text.length - normalizedNeedle.length) {
		const index = normalized.text.indexOf(normalizedNeedle, from);
		if (index < 0) break;
		const start = normalized.map[index];
		const end = normalized.map[index + normalizedNeedle.length - 1];
		if (start !== undefined && end !== undefined) {
			out.push({ start, end: end + 1 });
		}
		from = index + normalizedNeedle.length;
	}
	return out;
}

function findAllExact(content: string, needle: string): Occurrence[] {
	const out: Occurrence[] = [];
	let from = 0;
	while (from <= content.length - needle.length) {
		const index = content.indexOf(needle, from);
		if (index < 0) break;
		out.push({ start: index, end: index + needle.length });
		from = index + needle.length;
	}
	return out;
}

function normalizeSpace(text: string): string {
	return text.replace(/\s+/g, " ").trim();
}

function normalizeWithMap(text: string): { text: string; map: number[] } {
	let out = "";
	const map: number[] = [];
	let i = 0;
	while (i < text.length) {
		const char = text[i]!;
		if (/\s/.test(char)) {
			let j = i;
			while (j < text.length && /\s/.test(text[j]!)) j += 1;
			out += " ";
			map.push(i);
			i = j;
			continue;
		}
		const lower = char.toLowerCase();
		out += lower;
		for (let k = 0; k < lower.length; k += 1) map.push(i);
		i += 1;
	}
	return { text: out, map };
}
