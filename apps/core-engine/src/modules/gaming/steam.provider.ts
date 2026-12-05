import type { GamingNoteKind } from "@vorynth/types";
import type { GamingProvider, GamingProviderNote } from "./gaming.provider.js";
import { sanitizeGamingNote, sanitizeGamingTitle } from "./gaming.sanitize.js";

/**
 * Steam provider (v1.8.4) — notes only.
 *
 * The one Steam endpoint this provider calls is
 * `ISteamNews/GetNewsForApp/v2`, the DOCUMENTED Steamworks Web API for app
 * news (`partner.steamgames.com/doc/webapi/ISteamNews`). The public variant
 * needs no key (the publisher-only `GetNewsForAppAuthed` is not used). We
 * request only the official app feeds (`steam_community_announcements`,
 * `steam_news`) — the channels where release/patch announcements are published
 * — and never treat arbitrary external coverage as a game update.
 *
 * Game discovery is NOT this provider's job: the default title → AppID path is
 * the documented Wikidata adapter (see `wikidata.discovery.ts`). No Steam store
 * search, no `appdetails`, no Web API key, no scraping. Artwork URLs are
 * derived from the AppID on Steam's public CDN and cached locally only after
 * the same size/type/magic validation as any other image.
 */

const APP_ID_RE = /^\d{1,10}$/;
const NEWS_URL = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/";
/** The official app news channels — release/patch notes live here. */
const OFFICIAL_FEEDS = "steam_community_announcements,steam_news";
const USER_AGENT =
	"Mozilla/5.0 (compatible; Vorynth/1.8; +https://github.com/omidnw/vorynth)";
const TIMEOUT_MS = 15_000;

/** Hosts artwork may be cached from — Steam's own CDN only (no SSRF). */
export const STEAM_ARTWORK_HOST_SUFFIX = ".steamstatic.com";

interface SteamNewsItem {
	gid?: string;
	title?: string;
	author?: string;
	feedlabel?: string;
	date?: number;
	feedname?: string;
	feed_type?: number;
	tags?: string[];
	contents?: string;
}

/**
 * Classification uses only provider signals:
 * - `patchnotes` tag → patch notes (Steam's own event tag);
 * - official app feed (`feed_type` 1) → announcement;
 * - anything else → external coverage.
 * No prose/keyword inference, so a note is never called a "patch" or given a
 * version unless Steam itself labelled it that way.
 */
export function classifySteamNote(
	feedType: number | null | undefined,
	tags: unknown,
): GamingNoteKind {
	if (
		Array.isArray(tags) &&
		tags.some(
			(tag) => typeof tag === "string" && tag.toLowerCase() === "patchnotes",
		)
	) {
		return "patch";
	}
	if (feedType === 1) return "announcement";
	return "external";
}

/** Steam AppIDs are numeric, 1–10 digits. */
export function isValidSteamAppId(appId: string): boolean {
	return APP_ID_RE.test(appId.trim());
}

export class SteamGamingProvider implements GamingProvider {
	readonly id = "steam" as const;
	readonly displayName = "Steam";
	readonly attribution =
		"Game news and artwork from Steam (Valve Corporation) and the respective publishers. " +
		"Steam and the Steam logo are trademarks of Valve Corporation. Vorynth is not affiliated with or endorsed by Valve.";

	/** Injectable for tests; the app uses the global fetch. */
	private readonly fetchImpl: typeof fetch;
	private readonly now: () => number;

	constructor(fetchImpl: typeof fetch = fetch, now: () => number = Date.now) {
		this.fetchImpl = fetchImpl;
		this.now = now;
	}

	validateAppId(appId: string): boolean {
		return isValidSteamAppId(appId);
	}

	storeUrlFor(appId: string): string {
		return `https://store.steampowered.com/app/${encodeURIComponent(appId)}/`;
	}

	/** Stable, hash-free CDN paths for a game's store capsule/header. */
	artworkUrlsFor(appId: string): string[] {
		if (!isValidSteamAppId(appId)) return [];
		return [
			`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`,
			`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_231x87.jpg`,
		];
	}

	async getNotes(
		appId: string,
		count: number,
	): Promise<GamingProviderNote[] | null> {
		if (!isValidSteamAppId(appId)) return null;
		const url = new URL(NEWS_URL);
		url.searchParams.set("appid", appId);
		url.searchParams.set("count", String(Math.min(Math.max(count, 1), 50)));
		url.searchParams.set("maxlength", "0");
		url.searchParams.set("feeds", OFFICIAL_FEEDS);
		const body = await this.getJson<{
			appnews?: { newsitems?: SteamNewsItem[] };
		}>(url);
		const items = body?.appnews?.newsitems;
		if (!Array.isArray(items)) return null;

		const out: GamingProviderNote[] = [];
		for (const item of items) {
			const providerItemId =
				typeof item.gid === "string" ? item.gid.trim() : "";
			const title = sanitizeGamingTitle(item.title);
			if (!providerItemId || !title) continue;
			const feedType =
				typeof item.feed_type === "number" ? item.feed_type : null;
			const tags = Array.isArray(item.tags)
				? item.tags.filter((t): t is string => typeof t === "string")
				: [];
			const publishedAt =
				typeof item.date === "number" && item.date > 0
					? item.date * 1000
					: this.now();
			const body = sanitizeGamingNote(item.contents);
			out.push({
				providerItemId,
				title,
				// Canonical provider permalink (stable), never a rewritten URL.
				url: `https://store.steampowered.com/news/app/${appId}/view/${providerItemId}`,
				author: item.author?.trim() || null,
				feedName: item.feedname?.trim() || null,
				feedType,
				tags,
				kind: classifySteamNote(feedType, tags),
				publishedAt,
				contentText: body.text,
				images: body.images,
				sourceLabel: item.feedlabel?.trim() || "Steam",
			});
		}
		return out.sort((a, b) => b.publishedAt - a.publishedAt);
	}

	/** One guarded JSON request; null on any failure (never throws upstream). */
	private async getJson<T>(url: URL): Promise<T | null> {
		try {
			const res = await this.fetchImpl(url.toString(), {
				headers: { "user-agent": USER_AGENT, accept: "application/json" },
				redirect: "follow",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			if (!res.ok) return null;
			return (await res.json()) as T;
		} catch {
			return null;
		}
	}
}
