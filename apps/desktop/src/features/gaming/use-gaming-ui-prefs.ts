import { useCallback, useEffect, useMemo, useState } from "react";
import {
	useQuery,
	useQueryClient,
	type QueryClient,
} from "@tanstack/react-query";
import {
	fetchSettings,
	patchSettings,
} from "@/features/history/history-api.js";
import { EMPTY_GAME_FILTERS, type GameFilterState } from "./game-filters.js";
import type { AppSettings } from "@vorynth/types";

/**
 * Persistent Gaming UI preferences (v1.8.5).
 *
 * The Gaming page used to forget every choice on navigation: the note-type
 * filter, the followed-game target, sort orders and the metadata filters all
 * reset. These choices are user settings, so they live in the existing
 * `app_settings` store (one `gaming.ui` object) and travel with settings
 * export/backup. Nothing here is provider data.
 *
 * Clear/reset actions write the defaults back — that is the only thing that
 * removes a stored choice.
 */

export type FollowingSort =
	| "title-asc"
	| "title-desc"
	| "release-new"
	| "release-old"
	| "followed-new"
	| "notes-desc"
	| "publisher-asc";

export type LibrarySort =
	| "title-asc"
	| "title-desc"
	| "release-new"
	| "release-old"
	| "installed-first"
	| "most-played";

export type GamingNoteFilter = "all" | "patch" | "announcement" | "external";

export interface GamingFollowingPrefs {
	sort: FollowingSort;
	filters: GameFilterState;
	favoritesOnly: boolean;
	/**
	 * Pinned games the list is narrowed to (clicked favorites). Multi-select:
	 * every chosen favorite stays selected until it is clicked again or the
	 * filters are cleared, so the view survives navigation and restarts.
	 */
	favoriteGameIds: string[];
}

export interface GamingLibraryPrefs {
	sort: LibrarySort;
	filters: GameFilterState;
}

export interface GamingUiPrefs {
	following: GamingFollowingPrefs;
	library: GamingLibraryPrefs;
	selectedGame: string | null;
	noteFilter: GamingNoteFilter;
}

/** The settings key that holds the whole Gaming UI preference object. */
export const GAMING_UI_SETTINGS_KEY = "gaming.ui";

const FOLLOWING_SORTS: FollowingSort[] = [
	"title-asc",
	"title-desc",
	"release-new",
	"release-old",
	"followed-new",
	"notes-desc",
	"publisher-asc",
];

const LIBRARY_SORTS: LibrarySort[] = [
	"title-asc",
	"title-desc",
	"release-new",
	"release-old",
	"installed-first",
	"most-played",
];

const NOTE_FILTERS: GamingNoteFilter[] = [
	"all",
	"patch",
	"announcement",
	"external",
];

/**
 * Every default in one place. `reset` semantics are just "write these back",
 * so a clear action can never leave a stale selection behind.
 */
export const DEFAULT_GAMING_UI_PREFS: GamingUiPrefs = {
	following: {
		sort: "title-asc",
		filters: EMPTY_GAME_FILTERS,
		favoritesOnly: false,
		favoriteGameIds: [],
	},
	library: { sort: "title-asc", filters: EMPTY_GAME_FILTERS },
	selectedGame: null,
	noteFilter: "all",
};

function asRecord(value: unknown): Record<string, unknown> | null {
	return value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

/** Merge stored filters over the defaults, ignoring non-string values. */
function readFilters(value: unknown): GameFilterState {
	const stored = asRecord(value);
	if (!stored) return { ...EMPTY_GAME_FILTERS };
	const out = { ...EMPTY_GAME_FILTERS } as Record<string, string>;
	for (const key of Object.keys(EMPTY_GAME_FILTERS)) {
		const candidate = stored[key];
		if (typeof candidate === "string") out[key] = candidate;
	}
	return out as unknown as GameFilterState;
}

/**
 * Read the selected favorites. v1.8.5 stored one `favoriteGameId`; v1.8.6
 * stores a list. The legacy value is migrated on read so an existing selection
 * survives the upgrade, and duplicates/empty values are ignored.
 */
function readFavoriteIds(following: Record<string, unknown> | null): string[] {
	const out: string[] = [];
	const stored = following?.favoriteGameIds;
	if (Array.isArray(stored)) {
		for (const value of stored) {
			if (
				typeof value === "string" &&
				value.length > 0 &&
				!out.includes(value)
			) {
				out.push(value);
			}
		}
	} else if (
		typeof following?.favoriteGameId === "string" &&
		following.favoriteGameId.length > 0
	) {
		out.push(following.favoriteGameId);
	}
	return out.slice(0, 100);
}

function readPrefs(value: unknown): GamingUiPrefs {
	const stored = asRecord(value);
	if (!stored) return DEFAULT_GAMING_UI_PREFS;
	const following = asRecord(stored.following);
	const library = asRecord(stored.library);
	const followSort = following?.sort;
	const librarySort = library?.sort;
	const noteFilter = stored.noteFilter;
	return {
		following: {
			sort: FOLLOWING_SORTS.includes(followSort as FollowingSort)
				? (followSort as FollowingSort)
				: DEFAULT_GAMING_UI_PREFS.following.sort,
			filters: readFilters(following?.filters),
			favoritesOnly: following?.favoritesOnly === true,
			favoriteGameIds: readFavoriteIds(following),
		},
		library: {
			sort: LIBRARY_SORTS.includes(librarySort as LibrarySort)
				? (librarySort as LibrarySort)
				: DEFAULT_GAMING_UI_PREFS.library.sort,
			filters: readFilters(library?.filters),
		},
		selectedGame:
			typeof stored.selectedGame === "string" && stored.selectedGame
				? stored.selectedGame
				: null,
		noteFilter: NOTE_FILTERS.includes(noteFilter as GamingNoteFilter)
			? (noteFilter as GamingNoteFilter)
			: "all",
	};
}

/** Read the preference object from any app-settings cache snapshot. */
function prefsFromSettings(settings: AppSettings | undefined): GamingUiPrefs {
	return readPrefs(settings?.[GAMING_UI_SETTINGS_KEY]);
}

/**
 * One shared write queue across every hook instance.
 *
 * GamingPage selects the reading game while FollowingNav toggles the favorite
 * filter; those are two components with two hook instances. Sending two
 * whole-object PATCHes concurrently let a late response resurrect the previous
 * value. The queue merges to the latest object and writes it serially.
 */
let queuedPrefs: GamingUiPrefs | null = null;
let writingPrefs = false;
const savingListeners = new Set<(saving: boolean) => void>();

function notifySaving(saving: boolean): void {
	for (const listener of savingListeners) listener(saving);
}

async function flushPrefs(queryClient: QueryClient): Promise<void> {
	if (writingPrefs) return;
	writingPrefs = true;
	notifySaving(true);
	try {
		while (queuedPrefs) {
			const next = queuedPrefs;
			queuedPrefs = null;
			await patchSettings({ [GAMING_UI_SETTINGS_KEY]: next });
		}
	} catch {
		void queryClient.invalidateQueries({ queryKey: ["app-settings"] });
	} finally {
		writingPrefs = false;
		notifySaving(false);
		if (queuedPrefs) void flushPrefs(queryClient);
	}
}

/**
 * Read + write Gaming UI preferences.
 *
 * `update` merges synchronously against the latest cached settings, writes the
 * cache optimistically, then persists the whole object. A failed write
 * refetches the server truth.
 */
export function useGamingUiPrefs() {
	const queryClient = useQueryClient();
	const settings = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
		staleTime: 30_000,
	});
	// Memoize by the stored value: structural sharing keeps the raw object
	// stable across refetches, so filter/sort identities only change when the
	// setting actually changes (required by the list-reset effects).
	const rawPrefs = settings.data?.[GAMING_UI_SETTINGS_KEY];
	const prefs = useMemo(() => readPrefs(rawPrefs), [rawPrefs]);

	const [saving, setSaving] = useState(false);
	useEffect(() => {
		savingListeners.add(setSaving);
		return () => {
			savingListeners.delete(setSaving);
		};
	}, []);

	const update = useCallback(
		(patch: Partial<GamingUiPrefs>) => {
			const current = prefsFromSettings(
				queryClient.getQueryData<AppSettings>(["app-settings"]),
			);
			const next: GamingUiPrefs = { ...current, ...patch };
			queryClient.setQueryData<AppSettings>(["app-settings"], (old) => ({
				...(old ?? {}),
				[GAMING_UI_SETTINGS_KEY]: next,
			}));
			queuedPrefs = next;
			void flushPrefs(queryClient);
		},
		[queryClient],
	);

	const updateFollowing = useCallback(
		(patch: Partial<GamingFollowingPrefs>) => {
			const current = prefsFromSettings(
				queryClient.getQueryData<AppSettings>(["app-settings"]),
			);
			update({ following: { ...current.following, ...patch } });
		},
		[queryClient, update],
	);

	/** Add/remove one favorite from the selection, from the latest cached state
	 * (safe against a stale render when chips are clicked quickly). */
	const toggleFavoriteGame = useCallback(
		(appId: string) => {
			const current = prefsFromSettings(
				queryClient.getQueryData<AppSettings>(["app-settings"]),
			);
			const selected = current.following.favoriteGameIds;
			const favoriteGameIds = selected.includes(appId)
				? selected.filter((id) => id !== appId)
				: [...selected, appId];
			update({
				selectedGame: appId,
				following: { ...current.following, favoriteGameIds },
			});
		},
		[queryClient, update],
	);

	const updateLibrary = useCallback(
		(patch: Partial<GamingLibraryPrefs>) => {
			const current = prefsFromSettings(
				queryClient.getQueryData<AppSettings>(["app-settings"]),
			);
			update({ library: { ...current.library, ...patch } });
		},
		[queryClient, update],
	);

	const resetFollowing = useCallback(
		() => updateFollowing(DEFAULT_GAMING_UI_PREFS.following),
		[updateFollowing],
	);
	const resetLibrary = useCallback(
		() => updateLibrary(DEFAULT_GAMING_UI_PREFS.library),
		[updateLibrary],
	);

	return {
		prefs,
		/** False until the first settings read settles (stored values not shown yet). */
		ready: settings.isFetched,
		saving,
		update,
		updateFollowing,
		toggleFavoriteGame,
		updateLibrary,
		resetFollowing,
		resetLibrary,
	};
}
