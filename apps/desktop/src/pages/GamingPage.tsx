import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DocsHelpButton } from "@/features/docs/DocsHelpButton.js";
import { Icon } from "@/components/ui/Icon";
import { isTauriShell } from "@/features/plugins/plugins-folder.js";
import {
	fetchGamingGames,
	fetchGamingHistoryEntry,
	fetchGamingNotes,
	fetchGamingStatus,
	refreshGaming,
	refreshGamingArtwork,
	refreshGamingGame,
	setGamingFavorite,
	unfollowGamingGame,
} from "@/features/gaming/gaming-api.js";
import {
	resolveCitationTarget,
	type CitationTarget,
} from "@/features/gaming/citation-target.js";
import { FollowingNav } from "@/features/gaming/FollowingNav.js";
import { LocalSteamPanel } from "@/features/gaming/LocalSteamPanel.js";
import { NotesPanel, type NoteFilter } from "@/features/gaming/NotesPanel.js";
import { useGamingUiPrefs } from "@/features/gaming/use-gaming-ui-prefs.js";
import { SteamStoreSearch } from "@/features/gaming/SteamStoreSearch.js";
import { openSteamApp } from "@/features/gaming/steam-launch.js";
import type { GamingGame } from "@vorynth/types";

/**
 * Gaming (v1.8.4) — the bundled System Plugin's page.
 *
 * Hierarchy: Steam Store Search is the always-available hero (add a game by
 * name, AppID or URL), Following is the game navigation column, and Patch Notes
 * is the primary roomy reading panel. My Library (installed games) is a
 * separate, collapsed-by-default import tool so it never competes with the
 * store search or the notes. Optional Steam setup is a compact recommendation
 * that deep-links into the existing focused Settings card.
 *
 * The page never invents a version or a change: classification comes from
 * Steam's own `patchnotes` tag / official feed, and every note links back to
 * its original Steam post. Installed, Following, and In Steam Library remain
 * distinct verified states — installed games are not the account library and
 * never a purchase.
 *
 * Turned off in Settings → General → Gaming, the route is unreachable
 * (`RequireGaming`), the sidebar entry disappears, and the engine stops
 * requests while keeping cached data until the user clears it.
 */

export function GamingPage() {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	// The note filter and the selected game are remembered by the engine's
	// `gaming.ui` settings object; clear/reset actions write the defaults back.
	const { prefs, ready: prefsReady, update } = useGamingUiPrefs();
	const filter = prefs.noteFilter;
	const setFilter = (next: NoteFilter) => update({ noteFilter: next });
	const [selected, setSelected] = useState<string | null>(null);
	const appliedStoredSelection = useRef(false);
	const [unfollowTarget, setUnfollowTarget] = useState<GamingGame | null>(null);
	const [ownedIds, setOwnedIds] = useState<string[]>([]);
	const storeInputRef = useRef<HTMLInputElement>(null);
	const [searchParams] = useSearchParams();
	const citationGame = searchParams.get("game") ?? "";
	const citationProvider = searchParams.get("provider") ?? "steam";
	const citationNote = searchParams.get("note") ?? "";
	const citationRecordId = searchParams.get("record") ?? "";
	const citationNumberRaw = searchParams.get("cite") ?? "";
	const citationNonce = searchParams.get("nonce") ?? "";
	const citationNumber = Number(citationNumberRaw);
	// Saved-image jumps reuse `game`/`note` and add `image` + `nonce`.
	const imageNoteId = searchParams.get("image") ? citationNote : "";
	const imageUrl = searchParams.get("image") ?? "";
	const imageTarget =
		imageNoteId && imageUrl
			? { noteId: imageNoteId, url: imageUrl, nonce: citationNonce }
			: null;

	const status = useQuery({
		queryKey: ["gaming-status"],
		queryFn: fetchGamingStatus,
		staleTime: 60_000,
	});
	const games = useQuery({
		queryKey: ["gaming-games"],
		queryFn: fetchGamingGames,
	});
	const notes = useQuery({
		queryKey: ["gaming-notes", selected, status.data?.mode ?? "unknown"],
		queryFn: () =>
			fetchGamingNotes(selected ?? "", status.data?.mode === "public"),
		// Wait for the mode before touching notes: local mode must never make an
		// automatic online request (only the explicit Fetch notes button does).
		enabled: selected !== null && status.isFetched,
		retry: false,
	});
	const citationRecord = useQuery({
		queryKey: ["gaming-citation-record", citationRecordId],
		queryFn: () => fetchGamingHistoryEntry(citationRecordId),
		enabled: Boolean(citationRecordId),
		retry: false,
	});

	// Restore the last-reading game once, then keep the selection valid against
	// the followed list (a forgotten/unfollowed game falls back to the first).
	useEffect(() => {
		if (!prefsReady || appliedStoredSelection.current) return;
		appliedStoredSelection.current = true;
		if (prefs.selectedGame) setSelected(prefs.selectedGame);
	}, [prefsReady, prefs.selectedGame]);

	useEffect(() => {
		if (games.data && games.data.length > 0) {
			if (!selected || !games.data.some((g) => g.appId === selected)) {
				setSelected(games.data[0]!.appId);
			}
		} else if (games.data && games.data.length === 0) {
			setSelected(null);
		}
	}, [games.data, selected]);

	// A citation click carries the trusted game identity; select that game (and
	// reset the note filter so the cited patch is visible).
	useEffect(() => {
		if (!citationGame || !games.data) return;
		const match = games.data.find(
			(game) =>
				game.appId === citationGame && game.provider === citationProvider,
		);
		if (match && selected !== match.appId) {
			setSelected(match.appId);
			update({ selectedGame: match.appId });
		}
	}, [citationGame, citationProvider, games.data, selected]);

	// A history citation reopens that record's scope, so the cited note and the
	// analysis that produced it appear together on the Gaming page.
	useEffect(() => {
		if (!citationRecordId) return;
		if (citationRecord.isLoading) return;
		const scope = citationRecord.data?.payload.scopeKind ?? "all";
		if (prefs.noteFilter !== scope) update({ noteFilter: scope });
	}, [
		citationRecordId,
		citationRecord.data,
		citationRecord.isLoading,
		citationNonce,
		prefs.noteFilter,
		update,
	]);

	// An image jump always shows every note type before scrolling.
	useEffect(() => {
		if (!imageUrl) return;
		setFilter("all");
	}, [imageUrl, citationNonce]);

	// Resolve the citation only after the target game's reader has mounted and
	// its notes are loaded; never fall back while that data is still arriving.
	const citationTarget: CitationTarget | null = useMemo(() => {
		if (!citationRecordId || !citationNote || !citationNumberRaw) return null;
		if (citationRecord.isLoading || games.isLoading) {
			return { status: "loading" };
		}
		if (selected && notes.isLoading) return { status: "loading" };
		return resolveCitationTarget({
			record: citationRecord.data ?? null,
			recordId: citationRecordId,
			provider: citationProvider,
			appId: citationGame,
			noteId: citationNote,
			cite: citationNumber,
			notes: notes.data?.notes,
			nonce: citationNonce,
		});
	}, [
		citationRecordId,
		citationNote,
		citationNumberRaw,
		citationNumber,
		citationProvider,
		citationGame,
		citationNonce,
		citationRecord.isLoading,
		citationRecord.data,
		games.isLoading,
		selected,
		notes.isLoading,
		notes.data,
	]);

	const invalidateGames = () => {
		void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
		void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
	};

	const unfollow = useMutation({
		mutationFn: unfollowGamingGame,
		onSuccess: () => {
			setUnfollowTarget(null);
			invalidateGames();
			void queryClient.invalidateQueries({ queryKey: ["gaming-notes"] });
		},
	});
	const refreshAll = useMutation({
		mutationFn: () => refreshGaming(true),
		onSuccess: () => {
			invalidateGames();
			void queryClient.invalidateQueries({ queryKey: ["gaming-notes"] });
		},
	});
	const refreshOne = useMutation({
		mutationFn: (appId: string) => refreshGamingGame(appId),
		onSuccess: () => {
			invalidateGames();
			void queryClient.invalidateQueries({ queryKey: ["gaming-notes"] });
		},
	});
	// Explicit artwork opt-in only: the engine uses its fixed Steam-CDN sources.
	const fetchArtwork = useMutation({
		mutationFn: (appId: string) => refreshGamingArtwork(appId),
		onSuccess: () => {
			invalidateGames();
		},
	});

	// Favorites are user-owned pins; update the list immediately and fall back
	// to the server state if the engine refuses the write.
	const favorite = useMutation({
		mutationFn: (input: { appId: string; favorite: boolean }) =>
			setGamingFavorite(input.appId, input.favorite),
		onMutate: async (input) => {
			await queryClient.cancelQueries({ queryKey: ["gaming-games"] });
			const previous = queryClient.getQueryData<GamingGame[]>(["gaming-games"]);
			queryClient.setQueryData<GamingGame[]>(["gaming-games"], (current) =>
				current?.map((game) =>
					game.appId === input.appId
						? { ...game, favorite: input.favorite }
						: game,
				),
			);
			return { previous };
		},
		onError: (_error, _input, context) => {
			if (context?.previous) {
				queryClient.setQueryData(["gaming-games"], context.previous);
			}
		},
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
		},
	});

	const selectedGame = useMemo(
		() => games.data?.find((g) => g.appId === selected) ?? null,
		[games.data, selected],
	);
	// Desktop-only recommendation: shown only after status resolves, while the
	// local Steam opt-in is off — regardless of whether Steam is installed.
	// Hidden in the browser/LAN webview (no capability/desktop prompt).
	const showSteamSetup =
		isTauriShell() &&
		status.isSuccess &&
		!status.isFetching &&
		!status.isError &&
		status.data.mode === "public" &&
		!status.data.steam.optedIn;

	const followedIds = new Set((games.data ?? []).map((g) => g.appId));
	const ownedIdSet = new Set(ownedIds);

	const focusStoreSearch = () => {
		storeInputRef.current?.focus();
	};
	const handleStoreFollowed = (appId: string) => {
		setSelected(appId);
		update({ selectedGame: appId });
		invalidateGames();
	};
	const selectGameManually = (appId: string) => {
		setSelected(appId);
		update({ selectedGame: appId });
		// A manual game switch ends any in-flight citation target so the reader
		// never shows a fallback for a citation the user just navigated away from.
		if (citationRecordId) navigate("/gaming", { replace: true });
	};
	const openGamingSettings = () => {
		navigate("/settings?section=gaming-local-steam");
	};

	return (
		<section className="mx-auto w-full max-w-max-content-width px-gutter py-12">
			<header className="mb-8">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="min-w-0">
						<h2 className="mb-2 flex items-center gap-3 font-headline text-headline-lg text-primary dark:text-primary-fixed">
							<Icon name="sports_esports" className="text-[32px]" />
							{t("gaming.title")}
						</h2>
						<p className="font-body text-body-md text-on-surface-variant">
							{t("gaming.subtitle")}
						</p>
					</div>
					<div className="flex items-center gap-2">
						<Button
							variant="secondary"
							size="sm"
							icon="refresh"
							onClick={() => refreshAll.mutate()}
							disabled={refreshAll.isPending}
						>
							{refreshAll.isPending
								? t("gaming.refreshing")
								: status.data?.mode === "local"
									? t("gaming.localFetchNotes")
									: t("gaming.refreshAll")}
						</Button>
						<DocsHelpButton sectionId="gaming" />
					</div>
				</div>
			</header>

			{/* Primary entry point: Store search stays in every mode. */}
			<SteamStoreSearch
				followedIds={followedIds}
				ownedIds={ownedIdSet}
				inputRef={storeInputRef}
				onFollowed={handleStoreFollowed}
				steamDetected={status.data?.steam.detected === true}
			/>

			{/* Secondary band: the local import tool, or its setup recommendation. */}
			{status.data?.mode === "local" ? (
				<div className="mb-6">
					<LocalSteamPanel
						onImported={invalidateGames}
						ownedIds={ownedIdSet}
						onOwnedChange={setOwnedIds}
						followedIds={followedIds}
						steamAccount={status.data?.steam.account ?? null}
					/>
				</div>
			) : showSteamSetup ? (
				<div className="mb-6">
					<LibrarySetupCard onOpen={openGamingSettings} />
				</div>
			) : null}

			<FollowingNav
				games={games.data}
				isLoading={games.isLoading}
				isError={games.isError}
				selected={selected}
				ownedIds={ownedIdSet}
				mode={status.data?.mode}
				onSelect={selectGameManually}
				onUnfollow={setUnfollowTarget}
				onSearchInSteam={(appId) => void openSteamApp(appId)}
				onFetchArtwork={(appId) => fetchArtwork.mutate(appId)}
				fetchingArtworkAppId={
					fetchArtwork.isPending ? (fetchArtwork.variables ?? null) : null
				}
				artworkErrorAppId={
					fetchArtwork.isError ? (fetchArtwork.variables ?? null) : null
				}
				onRetry={() => void games.refetch()}
				onFindGame={focusStoreSearch}
				onFavorite={(game, next) =>
					favorite.mutate({ appId: game.appId, favorite: next })
				}
				favoritePendingId={
					favorite.isPending ? (favorite.variables?.appId ?? null) : null
				}
				canLaunchSteam={isTauriShell() && status.data?.steam.detected === true}
			/>

			<div className="mt-8">
				<NotesPanel
					game={selectedGame}
					notes={notes.data}
					isLoading={notes.isLoading}
					isError={notes.isError}
					isRefreshing={refreshOne.isPending}
					filter={filter}
					onFilter={setFilter}
					onRefresh={() => {
						if (selectedGame) refreshOne.mutate(selectedGame.appId);
					}}
					onRetry={() => void notes.refetch()}
					onFindGame={focusStoreSearch}
					mode={status.data?.mode}
					citationTarget={citationTarget}
					focusRecordId={citationRecordId || null}
					imageTarget={imageTarget}
					canLaunchSteam={
						isTauriShell() && status.data?.steam.detected === true
					}
				/>
			</div>

			{/* Attribution sits directly under the reader (v1.8.5) and above the
			    page divider; the cache policy stays below the divider. */}
			{status.data ? (
				<div className="mt-4 space-y-1">
					<p className="font-body text-body-sm text-on-surface-variant">
						{status.data.discovery.attribution}
					</p>
					<p className="font-body text-body-sm text-on-surface-variant">
						{status.data.attribution}
					</p>
				</div>
			) : null}

			<footer className="mt-4 border-t border-outline-variant pt-4">
				{status.data ? (
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.cacheNote", {
							days: status.data.limits.retentionDays,
						})}{" "}
						<Link
							to="/settings?section=gaming-local-steam"
							className="text-primary underline"
						>
							{t("gaming.manageCache")}
						</Link>
					</p>
				) : null}
			</footer>

			<ConfirmDialog
				open={unfollowTarget !== null}
				title={t("gaming.unfollowTitle")}
				message={t("gaming.unfollowMessage", {
					game: unfollowTarget?.title ?? "",
				})}
				confirmLabel={t("gaming.unfollow")}
				cancelLabel={t("common.cancel")}
				icon="remove_circle"
				danger
				confirming={unfollow.isPending}
				onConfirm={() => {
					if (unfollowTarget) unfollow.mutate(unfollowTarget.appId);
				}}
				onCancel={() => setUnfollowTarget(null)}
			/>
		</section>
	);
}

/**
 * Compact "My Library" band while local Steam is off. It points at the existing
 * focused Settings card — it does not duplicate setup or start anything.
 */
function LibrarySetupCard({ onOpen }: { onOpen: () => void }) {
	const { t } = useTranslation();
	return (
		<section
			aria-labelledby="gaming-library-setup"
			className="rounded-xl border border-outline-variant bg-surface-container-low p-4"
		>
			<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="min-w-0">
					<h3
						id="gaming-library-setup"
						className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant"
					>
						<Icon name="folder_open" className="text-base" />
						{t("gaming.myLibraryTitle")}
					</h3>
					<p className="mt-1 flex items-start gap-2 font-label text-label-md text-on-surface">
						<Icon name="computer" className="mt-0.5 text-[18px] text-primary" />
						{t("gaming.recommendationTitle")}
					</p>
					<p className="mt-1 font-body text-body-sm text-on-surface-variant">
						{t("gaming.recommendationBody")}
					</p>
				</div>
				<Button
					variant="secondary"
					size="sm"
					icon="settings"
					onClick={onOpen}
					className="shrink-0"
				>
					{t("gaming.recommendationAction")}
				</Button>
			</div>
		</section>
	);
}
