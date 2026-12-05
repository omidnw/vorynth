import type {
	GamingNoteImage,
	GamingNoteKind,
	GamingProviderId,
} from "@vorynth/types";

/**
 * Gaming notes provider contract (v1.8.4).
 *
 * A provider answers one question: "what did this game publish recently?" It
 * does not discover games — that is `GamingDiscovery` (Wikidata) — and it does
 * not decide what is cached or how long it lives. `GamingService` owns
 * retention, bounds, rate limiting, and sanitization.
 */
export interface GamingProviderNote {
	/** The provider's stable item id (Steam `gid`) — the dedup key. */
	providerItemId: string;
	title: string;
	/** Original provider link — kept verbatim. */
	url: string;
	author: string | null;
	feedName: string | null;
	feedType: number | null;
	tags: string[];
	/** Classified only from provider signals — never inferred from prose. */
	kind: GamingNoteKind;
	publishedAt: number;
	/** Sanitized plain text (safe to render, readable offline). */
	contentText: string;
	/** Validated Steam-CDN images with their position in `contentText`. */
	images?: GamingNoteImage[];
	/** Publisher/feed credit shown with the note. */
	sourceLabel: string;
}

export interface GamingProvider {
	readonly id: GamingProviderId;
	readonly displayName: string;
	/** Attribution line the UI must display with provider content. */
	readonly attribution: string;
	/** True for a syntactically valid provider id (never a lookup). */
	validateAppId(appId: string): boolean;
	/** Canonical store page for an id. */
	storeUrlFor(appId: string): string;
	/** Candidate artwork URLs for a game, in preference order. */
	artworkUrlsFor(appId: string): string[];
	/** Recent notes, newest first; null when the provider is unreachable. */
	getNotes(appId: string, count: number): Promise<GamingProviderNote[] | null>;
}
