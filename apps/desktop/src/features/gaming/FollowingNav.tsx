import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { useGamingArtwork } from "@/features/gaming/use-gaming-artwork.js";
import type { GamingGame } from "@vorynth/types";

const PAGE_SIZE = 10;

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
	/** True when this desktop has a detected Steam client to open. */
	canLaunchSteam: boolean;
}) {
	const { t } = useTranslation();
	const [term, setTerm] = useState("");
	const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
	const count = games?.length ?? 0;
	const query = term.trim().toLowerCase();

	useEffect(() => {
		setVisibleCount(PAGE_SIZE);
	}, [term]);

	const filtered = useMemo(() => {
		const all = games ?? [];
		if (!query) return all;
		return all.filter(
			(game) =>
				game.title.toLowerCase().includes(query) || game.appId.includes(query),
		);
	}, [games, query]);
	const visible = filtered.slice(0, visibleCount);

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
					<div className="mb-3">
						<Input
							icon="search"
							value={term}
							onChange={(event) => setTerm(event.target.value)}
							placeholder={t("gaming.followingSearchPlaceholder")}
							aria-label={t("gaming.followingSearchPlaceholder")}
						/>
					</div>

					{filtered.length === 0 ? (
						<GhostCard className="flex flex-col items-start gap-2">
							<p className="font-label text-label-md text-on-surface">
								{t("gaming.followingSearchEmpty")}
							</p>
							<Button variant="ghost" size="sm" onClick={() => setTerm("")}>
								{t("gaming.filterAll")}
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
	canLaunchSteam: boolean;
}) {
	const { t } = useTranslation();
	const [broken, setBroken] = useState(false);
	const artwork = useGamingArtwork(game.artworkUrl);
	const showArt = Boolean(artwork) && !broken;
	// Imported local games start with no artwork (and no network request).
	// Offer an explicit, bounded Steam fetch only while nothing is known.
	const needsArtwork = !game.artworkCached && !game.artworkUrl;

	return (
		<li className="min-w-0">
			<div
				className={
					selected
						? "overflow-hidden rounded-xl border-2 border-primary bg-surface-container-low"
						: "overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low"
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
						</span>
					</span>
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

function Badge({ label }: { label: string }) {
	return (
		<span className="rounded bg-surface-container-high px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-surface-variant">
			{label}
		</span>
	);
}

function initials(title: string): string {
	const parts = title.trim().split(/\s+/).slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}
