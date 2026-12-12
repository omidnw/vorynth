import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import { GameFilters } from "@/features/gaming/GameFilters.js";
import {
	countActiveGameFilters,
	EMPTY_GAME_FILTERS,
	gameMatchesFilters,
	type GameFilterState,
} from "@/features/gaming/game-filters.js";
import {
	useGamingUiPrefs,
	type FollowingSort,
} from "@/features/gaming/use-gaming-ui-prefs.js";
import { GamingTip, GAMING_TIP_IDS } from "@/features/gaming/GamingTip.js";
import { gameFlags } from "@/features/gaming/game-flags.js";
import { useGamingArtwork } from "@/features/gaming/use-gaming-artwork.js";
import type { GamingGame } from "@vorynth/types";

const PAGE_SIZE = 10;

type SortKey = FollowingSort;

/**
 * Following (v1.8.4) — the page's game navigation, kept as a card grid above
 * the Patch Notes reader. A dedicated search filters the followed games; the
 * first 10 are shown and "Load More" reveals the rest. Each card selects a game
 * as the reading target and shows only verified badges: Following (this list),
 * Installed (local scan) and In Steam Library (optional account lookup).
 */
export function FollowingNav({
	games,
	isLoading,
	isError,
	selected,
	ownedIds,
	mode,
	onSelect,
	onUnfollow,
	onSearchInSteam,
	onFetchArtwork,
	fetchingArtworkAppId,
	artworkErrorAppId,
	onRetry,
	onFindGame,
	onFavorite,
	favoritePendingId,
	canLaunchSteam,
}: {
	games: GamingGame[] | undefined;
	isLoading: boolean;
	isError: boolean;
	selected: string | null;
	ownedIds: Set<string>;
	mode: "public" | "local" | undefined;
	onSelect: (appId: string) => void;
	onUnfollow: (game: GamingGame) => void;
	onSearchInSteam: (appId: string) => void;
	onFetchArtwork: (appId: string) => void;
	fetchingArtworkAppId: string | null;
	artworkErrorAppId: string | null;
	onRetry: () => void;
	onFindGame: () => void;
	/** Pin/unpin a followed game (user-owned, stored by the engine). */
	onFavorite: (game: GamingGame, favorite: boolean) => void;
	/** AppID whose favorite write is in flight. */
	favoritePendingId: string | null;
	/** True when this desktop has a detected Steam client to open. */
	canLaunchSteam: boolean;
}) {
	const { t } = useTranslation();
	const [term, setTerm] = useState("");
	const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
	// Sort, metadata filters and the Favorites-only switch are remembered across
	// navigation/restarts until a clear/reset action writes the defaults back.
	const { prefs, updateFollowing, toggleFavoriteGame, resetFollowing } =
		useGamingUiPrefs();
	const sort = prefs.following.sort;
	const filters = prefs.following.filters;
	const favoritesOnly = prefs.following.favoritesOnly;
	const favoriteGameIds = prefs.following.favoriteGameIds;
	const selectedFavoriteIds = useMemo(
		() => new Set(favoriteGameIds),
		[favoriteGameIds],
	);
	const setSort = (value: SortKey) => updateFollowing({ sort: value });
	const setFilters = (next: GameFilterState) =>
		updateFollowing({ filters: next });
	const clearFilters = () =>
		updateFollowing({
			filters: { ...EMPTY_GAME_FILTERS },
			favoriteGameIds: [],
		});
	const toggleFavoriteFilter = (game: GamingGame) => {
		onSelect(game.appId);
		toggleFavoriteGame(game.appId);
	};
	const count = games?.length ?? 0;
	const query = term.trim().toLowerCase();

	useEffect(() => {
		setVisibleCount(PAGE_SIZE);
	}, [term, sort, filters, favoritesOnly, favoriteGameIds]);

	// The pinned strip always shows every favorite, independent of the current
	// search/filter, so a favorite stays reachable from anywhere on the page.
	const favorites = useMemo(
		() => (games ?? []).filter((game) => game.favorite),
		[games],
	);

	useEffect(() => {
		// Wait for the followed list before judging stored favorites missing;
		// drop only the IDs that no longer exist (a favorite was unfollowed).
		if (favoriteGameIds.length === 0 || !games) return;
		const known = new Set(games.map((game) => game.appId));
		const kept = favoriteGameIds.filter((id) => known.has(id));
		if (kept.length !== favoriteGameIds.length) {
			updateFollowing({ favoriteGameIds: kept });
		}
	}, [favoriteGameIds, games, updateFollowing]);

	const filtered = useMemo(() => {
		const all = games ?? [];
		// Search covers the whole identity of a game: title, AppID and every
		// cached publisher/developer value. Case-insensitive substring, so "2k"
		// finds 2K, 2K Games and the three Civilization titles alike.
		const matches = (game: (typeof all)[number]) =>
			[
				game.title,
				game.appId,
				game.publisher,
				game.developer,
				...(game.meta?.publishers ?? []),
				...(game.meta?.developers ?? []),
			].some(
				(value) =>
					typeof value === "string" &&
					value.toLocaleLowerCase().includes(query),
			);
		const searched = !query ? all : all.filter(matches);
		const pinned = favoritesOnly
			? searched.filter((game) => game.favorite)
			: searched;
		const selectedFavorites =
			favoriteGameIds.length > 0
				? pinned.filter((game) => selectedFavoriteIds.has(game.appId))
				: pinned;
		const scoped = selectedFavorites.filter((game) =>
			gameMatchesFilters(game.meta, filters),
		);
		return sortGames(scoped, sort);
	}, [
		games,
		query,
		filters,
		favoritesOnly,
		favoriteGameIds,
		selectedFavoriteIds,
		sort,
	]);
	// An active filter is a precise query, so show every match instead of
	// hiding some behind Load More. Unfiltered browsing keeps its 10-card page.
	const filtering = favoritesOnly || countActiveGameFilters(filters) > 0;
	const visible = filtering ? filtered : filtered.slice(0, visibleCount);

	return (
		<section aria-labelledby="gaming-followed" className="min-w-0">
			<div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
				<h3
					id="gaming-followed"
					className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant"
				>
					<Icon name="library_books" className="text-base" />
					{t("gaming.following")}
					{games ? (
						<span className="font-mono text-[11px] text-on-tertiary-container">
							{t("gaming.followedCount", { count })}
						</span>
					) : null}
				</h3>
			</div>
			<p className="mb-3 font-body text-body-sm text-on-surface-variant">
				{t("gaming.followingNavHint")}
			</p>

			{isLoading ? (
				<p className="font-body text-body-md text-on-surface-variant">
					{t("gaming.loading")}
				</p>
			) : isError ? (
				<GhostCard className="flex flex-col items-start gap-3">
					<p className="font-body text-body-md text-error">
						{t("gaming.errorBody")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={onRetry}
					>
						{t("gaming.retry")}
					</Button>
				</GhostCard>
			) : games && games.length === 0 ? (
				<GhostCard className="flex flex-col items-center gap-3 text-center">
					<Icon
						name="sports_esports"
						className="text-[40px] text-on-tertiary-container"
					/>
					<h4 className="font-headline text-headline-md text-primary">
						{t("gaming.emptyTitle")}
					</h4>
					<p className="max-w-md font-body text-body-md text-on-surface-variant">
						{mode === "local"
							? t("gaming.localLibraryHint")
							: t("gaming.emptyBody")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="search"
						onClick={onFindGame}
					>
						{t("gaming.searchLabel")}
					</Button>
				</GhostCard>
			) : (
				<>
					<div className="mb-3 space-y-2">
						<div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
							<Input
								icon="search"
								value={term}
								onChange={(event) => setTerm(event.target.value)}
								placeholder={t("gaming.followingSearchPlaceholder")}
								aria-label={t("gaming.followingSearchPlaceholder")}
							/>
							<Select
								value={sort}
								onChange={(value) => setSort(value as SortKey)}
								aria-label={t("gaming.sortLabel")}
								options={[
									{ value: "title-asc", label: t("gaming.sortTitleAsc") },
									{ value: "title-desc", label: t("gaming.sortTitleDesc") },
									{ value: "release-new", label: t("gaming.sortReleaseNew") },
									{ value: "release-old", label: t("gaming.sortReleaseOld") },
									{ value: "followed-new", label: t("gaming.sortFollowedNew") },
									{ value: "notes-desc", label: t("gaming.sortNotesDesc") },
									{
										value: "publisher-asc",
										label: t("gaming.sortPublisherAsc"),
									},
								]}
							/>
						</div>
						<GameFilters
							metas={(games ?? []).map((game) => game.meta)}
							value={filters}
							onChange={setFilters}
							onClear={clearFilters}
							extraActive={favoriteGameIds.length > 0 ? 1 : 0}
						/>
						<div>
							<Button
								variant={favoritesOnly ? "secondary" : "ghost"}
								size="sm"
								icon={favoritesOnly ? "star" : "star_border"}
								iconFill={favoritesOnly}
								aria-pressed={favoritesOnly}
								onClick={() =>
									updateFollowing({ favoritesOnly: !favoritesOnly })
								}
							>
								{t("gaming.favoritesOnly")}
								<span className="rounded bg-primary-container px-1.5 py-0.5 font-mono text-[10px] text-on-primary-container">
									{favorites.length}
								</span>
							</Button>
						</div>
					</div>

					<GamingTip
						id={GAMING_TIP_IDS.followingSort}
						title={t("gaming.sortTipTitle")}
						className="mb-3"
					>
						{t("gaming.sortTipBody")}
					</GamingTip>

					<section
						aria-labelledby="gaming-favorites"
						className="mb-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-3"
					>
						<h4
							id="gaming-favorites"
							className="mb-2 flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-on-surface-variant"
						>
							<Icon name="star" fill className="text-[14px] text-secondary" />
							{t("gaming.favorites")}
							<span className="font-mono text-[11px] text-on-tertiary-container">
								{favorites.length}
							</span>
						</h4>
						{favorites.length === 0 ? (
							<p className="font-body text-body-sm text-on-surface-variant">
								{t("gaming.favoritesEmpty")}
							</p>
						) : (
							<>
								<ul role="list" className="flex flex-wrap gap-2">
									{favorites.map((game) => {
										const selectedFavorite = selectedFavoriteIds.has(
											game.appId,
										);
										return (
											<li key={game.appId} className="min-w-0">
												<Tooltip
													label={
														selectedFavorite
															? t("gaming.favoriteFilterOff", {
																	game: game.title,
																})
															: t("gaming.favoriteFilterOn", {
																	game: game.title,
																})
													}
													wrap
												>
													<button
														type="button"
														onClick={() => toggleFavoriteFilter(game)}
														aria-pressed={selectedFavorite}
														className={
															selectedFavorite
																? "flex max-w-full items-center gap-1.5 rounded-full border border-primary bg-surface-container-low px-2.5 py-0.5 font-label text-label-sm text-on-surface ring-2 ring-primary/40"
																: "flex max-w-full items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-0.5 font-label text-label-sm text-on-surface hover:border-primary"
														}
													>
														<Icon
															name={selectedFavorite ? "star" : "star_border"}
															fill={selectedFavorite}
															className="shrink-0 text-[13px] text-secondary"
														/>
														<span className="truncate">{game.title}</span>
													</button>
												</Tooltip>
											</li>
										);
									})}
								</ul>
								<GamingTip
									id={GAMING_TIP_IDS.favoriteSelection}
									title={t("gaming.favoritesMultiTipTitle")}
									icon="stars"
									className="mt-3"
								>
									{t("gaming.favoritesMultiTipBody")}
								</GamingTip>
								<p className="mt-2 font-body text-body-sm text-on-tertiary-container">
									{favoriteGameIds.length > 0
										? t("gaming.favoriteFilterActive", {
												count: favoriteGameIds.length,
											})
										: t("gaming.favoriteFilterHint")}
								</p>
							</>
						)}
					</section>

					{filtered.length === 0 ? (
						<GhostCard className="flex flex-col items-start gap-2">
							<p className="font-label text-label-md text-on-surface">
								{favoriteGameIds.length > 0
									? t("gaming.favoriteFilterNoMatch")
									: favoritesOnly
										? t("gaming.favoritesNoMatch")
										: t("gaming.followingSearchEmpty")}
							</p>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => {
									setTerm("");
									resetFollowing();
								}}
							>
								{t("gaming.favoritesShowAll")}
							</Button>
						</GhostCard>
					) : (
						<>
							<p className="mb-2 font-body text-body-sm text-on-tertiary-container">
								{t("gaming.followingShowing", {
									shown: visible.length,
									total: filtered.length,
								})}
							</p>
							<ul
								role="list"
								className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
							>
								{visible.map((game) => (
									<GameNavItem
										key={game.appId}
										game={game}
										selected={selected === game.appId}
										owned={ownedIds.has(game.appId)}
										onSelect={() => onSelect(game.appId)}
										onUnfollow={() => onUnfollow(game)}
										onSearchInSteam={() => onSearchInSteam(game.appId)}
										onFetchArtwork={() => onFetchArtwork(game.appId)}
										fetchingArtwork={fetchingArtworkAppId === game.appId}
										artworkFailed={artworkErrorAppId === game.appId}
										onToggleFavorite={() => onFavorite(game, !game.favorite)}
										favoritePending={favoritePendingId === game.appId}
										canLaunchSteam={canLaunchSteam}
									/>
								))}
							</ul>
							{visible.length < filtered.length ? (
								<div className="mt-3 flex justify-center">
									<Button
										variant="secondary"
										size="sm"
										icon="expand_more"
										onClick={() =>
											setVisibleCount((value) => value + PAGE_SIZE)
										}
									>
										{t("gaming.loadMore")}
									</Button>
								</div>
							) : null}
						</>
					)}
				</>
			)}
		</section>
	);
}

function GameNavItem({
	game,
	selected,
	owned,
	onSelect,
	onUnfollow,
	onSearchInSteam,
	onFetchArtwork,
	fetchingArtwork,
	artworkFailed,
	onToggleFavorite,
	favoritePending,
	canLaunchSteam,
}: {
	game: GamingGame;
	selected: boolean;
	owned: boolean;
	onSelect: () => void;
	onUnfollow: () => void;
	onSearchInSteam: () => void;
	onFetchArtwork: () => void;
	fetchingArtwork: boolean;
	artworkFailed: boolean;
	onToggleFavorite: () => void;
	favoritePending: boolean;
	canLaunchSteam: boolean;
}) {
	const { t } = useTranslation();
	const [broken, setBroken] = useState(false);
	const artwork = useGamingArtwork(game.artworkUrl);
	const flags = gameFlags(game.title);
	const showArt = Boolean(artwork) && !broken;
	// Imported local games start with no artwork (and no network request).
	// Offer an explicit, bounded Steam fetch only while nothing is known.
	const needsArtwork = !game.artworkCached && !game.artworkUrl;

	return (
		<li className="min-w-0">
			<div
				className={
					selected
						? "relative overflow-hidden rounded-xl border-2 border-primary bg-surface-container-low"
						: "relative overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low"
				}
			>
				<button
					type="button"
					onClick={onSelect}
					aria-pressed={selected}
					aria-controls="gaming-notes"
					aria-label={t("gaming.notesFor", { game: game.title })}
					className="block w-full text-start"
				>
					<span className="relative block aspect-[460/215] w-full overflow-hidden bg-surface-container-high">
						{showArt ? (
							<img
								src={artwork ?? ""}
								alt={t("gaming.artworkAlt", { game: game.title })}
								className="h-full w-full object-cover"
								loading="lazy"
								onError={() => setBroken(true)}
							/>
						) : (
							<span
								aria-hidden
								className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary-container to-secondary-container font-headline text-headline-lg text-on-primary-container"
							>
								{initials(game.title)}
							</span>
						)}
						{game.artworkCached ? (
							<span className="absolute end-2 top-2 rounded bg-surface/90 px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant">
								{t("gaming.cachedBadge")}
							</span>
						) : null}
					</span>
					<span className="block p-3">
						<span className="block truncate font-label text-label-md text-on-surface">
							{game.title}
						</span>
						<span className="mt-0.5 block truncate font-mono text-[11px] text-on-tertiary-container">
							{t("gaming.sourceSteam")} ·{" "}
							{t("gaming.appIdShort", { id: game.appId })}
						</span>
						<span className="mt-0.5 block truncate font-body text-body-sm text-on-surface-variant">
							{game.publisher ?? t("gaming.unknownPublisher")} ·{" "}
							{t("gaming.noteCount", { count: game.noteCount })}
						</span>
						<span className="mt-1 flex flex-wrap gap-1">
							<Badge label={t("gaming.following")} />
							{game.installed ? (
								<Badge label={t("gaming.localInstalled")} />
							) : null}
							{owned ? <Badge label={t("gaming.inSteamLibrary")} /> : null}
							{flags.test ? (
								<Badge label={t("gaming.badgeTest")} tone="warning" />
							) : null}
							{flags.demo ? (
								<Badge label={t("gaming.badgeDemo")} tone="secondary" />
							) : null}
						</span>
					</span>
				</button>
				<button
					type="button"
					onClick={onToggleFavorite}
					aria-pressed={game.favorite}
					aria-label={
						game.favorite
							? t("gaming.favoriteRemove", { game: game.title })
							: t("gaming.favoriteAdd", { game: game.title })
					}
					title={
						game.favorite
							? t("gaming.favoriteRemove", { game: game.title })
							: t("gaming.favoriteAdd", { game: game.title })
					}
					disabled={favoritePending}
					className={
						game.favorite
							? "absolute start-2 top-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 p-0 text-secondary disabled:opacity-60"
							: "absolute start-2 top-2 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 p-0 text-on-surface-variant transition-colors hover:text-secondary disabled:opacity-60"
					}
				>
					<Icon
						name={game.favorite ? "star" : "star_border"}
						fill={game.favorite}
						className="text-[20px]"
					/>
				</button>
				<div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant px-3 py-2">
					{canLaunchSteam ? (
						<button
							type="button"
							onClick={onSearchInSteam}
							title={t("gaming.localSearchInSteamHint")}
							className="flex items-center gap-1 font-label text-label-sm text-primary underline"
						>
							<Icon name="open_in_new" className="text-[16px]" />
							{t("gaming.openStore")}
						</button>
					) : (
						<a
							href={game.storeUrl}
							target="_blank"
							rel="noreferrer noopener"
							className="font-label text-label-sm text-primary underline"
						>
							{t("gaming.openStore")}
						</a>
					)}
					{needsArtwork ? (
						<button
							type="button"
							onClick={onFetchArtwork}
							disabled={fetchingArtwork}
							aria-label={t("gaming.artworkFetchAria", {
								game: game.title,
							})}
							className="flex items-center gap-1 font-label text-label-sm text-primary hover:underline disabled:opacity-60"
						>
							<Icon
								name={fetchingArtwork ? "hourglass_top" : "add_photo_alternate"}
								className="text-[16px]"
							/>
							{fetchingArtwork
								? t("gaming.artworkFetching")
								: t("gaming.artworkFetch")}
						</button>
					) : null}
					<button
						type="button"
						onClick={onUnfollow}
						className="flex items-center gap-1 font-label text-label-sm text-on-surface-variant hover:text-error"
						aria-label={t("gaming.unfollowAria", { game: game.title })}
					>
						<Icon name="remove_circle" className="text-[16px]" />
						{t("gaming.unfollow")}
					</button>
					{artworkFailed ? (
						<span
							role="alert"
							className="w-full font-body text-body-sm text-error"
						>
							{t("gaming.artworkFetchFailed")}
						</span>
					) : null}
				</div>
			</div>
		</li>
	);
}

function Badge({
	label,
	tone = "neutral",
}: {
	label: string;
	tone?: "neutral" | "warning" | "secondary";
}) {
	const className =
		tone === "warning"
			? "bg-warning/15 text-warning"
			: tone === "secondary"
				? "bg-secondary-container text-on-secondary-container"
				: "bg-surface-container-high text-on-surface-variant";
	return (
		<span
			className={`rounded px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider ${className}`}
		>
			{label}
		</span>
	);
}

function initials(title: string): string {
	const parts = title.trim().split(/\s+/).slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

/** Local, stable sort over the followed list (provider data only). */
function sortGames(games: GamingGame[], sort: SortKey): GamingGame[] {
	const list = games.slice();
	const byTitle = (a: GamingGame, b: GamingGame) =>
		a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
	switch (sort) {
		case "title-desc":
			return list.sort((a, b) => byTitle(b, a));
		case "release-new":
		case "release-old": {
			const direction = sort === "release-new" ? -1 : 1;
			return list.sort((a, b) => {
				const left = releaseTime(a.releaseDate);
				const right = releaseTime(b.releaseDate);
				if (left === null && right === null) return byTitle(a, b);
				if (left === null) return 1;
				if (right === null) return -1;
				return (left - right) * direction;
			});
		}
		case "followed-new":
			return list.sort((a, b) => b.followedAt - a.followedAt);
		case "notes-desc":
			return list.sort((a, b) => b.noteCount - a.noteCount || byTitle(a, b));
		case "publisher-asc":
			return list.sort((a, b) => {
				const left = a.publisher ?? "\uffff";
				const right = b.publisher ?? "\uffff";
				return (
					left.localeCompare(right, undefined, { sensitivity: "base" }) ||
					byTitle(a, b)
				);
			});
		default:
			return list.sort(byTitle);
	}
}

/** Steam's release date is free text; null when it cannot be parsed. */
function releaseTime(value: string | null): number | null {
	if (!value) return null;
	const parsed = Date.parse(value);
	if (Number.isFinite(parsed)) return parsed;
	// Steam also uses "Q3 2025", "Coming soon" and similar. Only a concrete
	// quarter can be ordered; everything else sorts after dated titles.
	const quarter = /^Q([1-4])\s+(\d{4})$/i.exec(value.trim());
	if (quarter) {
		const month = (Number(quarter[1]) - 1) * 3;
		return Date.UTC(Number(quarter[2]), month, 1);
	}
	return null;
}
