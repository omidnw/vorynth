import { useEffect, useState, type RefObject } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Reveal } from "@/components/ui/Reveal";
import {
	followGamingGame,
	searchSteamStore,
} from "@/features/gaming/gaming-api.js";
import { isTauriShell } from "@/features/plugins/plugins-folder.js";
import {
	openSteamApp,
	openSteamStore,
} from "@/features/gaming/steam-launch.js";
import type { SteamStoreSearchResult } from "@vorynth/types";

/**
 * Prominent Steam Store search (v1.8.4) — the page's primary entry point,
 * always available and independent of the local library opt-in. It is an
 * explicit online query by game name, AppID, or Steam URL; results come from
 * Valve's public store page with bounded parsing and are never confused with
 * Wikidata. While idle it offers two example titles and reminds you that a URL
 * or AppID works too. Nothing is followed (or searched) until you act.
 */

const SUGGESTIONS = [
	{ query: "THE FINALS", labelKey: "gaming.storeSuggestionFinals" },
	{ query: "Apex Legends", labelKey: "gaming.storeSuggestionApex" },
] as const;

export function SteamStoreSearch({
	followedIds,
	ownedIds,
	inputRef,
	onFollowed,
	steamDetected,
}: {
	followedIds: Set<string>;
	ownedIds: Set<string>;
	inputRef?: RefObject<HTMLInputElement>;
	onFollowed: (appId: string) => void;
	/** True when the desktop shell has detected an installed Steam client. */
	steamDetected: boolean;
}) {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const [query, setQuery] = useState("");
	const [submitted, setSubmitted] = useState("");
	const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());

	useEffect(() => {
		const term = query.trim();
		if (term.length < 2) {
			setSubmitted("");
			return;
		}
		const timer = setTimeout(() => setSubmitted(term), 450);
		return () => clearTimeout(timer);
	}, [query]);

	const search = useQuery({
		queryKey: ["steam-store-search", submitted],
		queryFn: () => searchSteamStore(submitted),
		enabled: submitted.length >= 2,
		retry: false,
	});

	const follow = useMutation({
		mutationFn: (result: SteamStoreSearchResult) =>
			followGamingGame({
				appId: result.appId,
				source: "store",
				title: result.title,
				...(result.imageUrl ? { imageUrl: result.imageUrl } : {}),
			}),
		onSuccess: (game) => {
			void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
			onFollowed(game.appId);
		},
	});

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const term = query.trim();
		if (term.length >= 2) setSubmitted(term);
	};
	const useSuggestion = (term: string) => {
		setQuery(term);
		setSubmitted(term);
		inputRef?.current?.focus();
	};
	const canOpenSteam = isTauriShell() && steamDetected;
	const data = search.data;
	const results = data?.results ?? [];
	const idle = submitted.length < 2 && query.trim().length < 2;

	return (
		<GhostCard className="mb-6">
			<form onSubmit={submit}>
				<h3 className="mb-2 flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant">
					<Icon name="storefront" className="text-base" />
					{t("gaming.storeSearchTitle")}
				</h3>
				<p className="mb-3 max-w-2xl font-body text-body-sm text-on-surface-variant">
					{t("gaming.storeSearchHint")}
				</p>
				<div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
					<div className="min-w-0 flex-1">
						<Input
							ref={inputRef}
							icon="search"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder={t("gaming.storeSearchPlaceholder")}
							aria-label={t("gaming.storeSearchTitle")}
						/>
					</div>
					<Button
						type="submit"
						size="sm"
						icon="search"
						className="shrink-0"
						disabled={query.trim().length < 2 || search.isFetching}
					>
						{search.isFetching
							? t("gaming.searching")
							: t("gaming.searchButton")}
					</Button>
				</div>

				{idle ? (
					<div className="mt-3">
						<p className="font-label text-label-sm uppercase tracking-widest text-on-tertiary-container">
							{t("gaming.storeSuggestLabel")}
						</p>
						<div className="mt-1.5 flex flex-wrap gap-2">
							{SUGGESTIONS.map((suggestion) => (
								<button
									key={suggestion.query}
									type="button"
									onClick={() => useSuggestion(suggestion.query)}
									aria-label={t("gaming.storeSuggestAria", {
										name: t(suggestion.labelKey),
									})}
									className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-3 py-1 font-label text-label-sm text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
								>
									<Icon name="search" className="text-[15px]" />
									{t(suggestion.labelKey)}
								</button>
							))}
						</div>
						<p className="mt-2 font-body text-body-sm text-on-tertiary-container">
							{t("gaming.storeUrlHint")}
						</p>
					</div>
				) : null}
			</form>

			<Reveal open={submitted.length >= 2}>
				<div className="mt-4" aria-live="polite">
					{search.isError ? (
						<StoreUnavailable
							canOpenSteam={canOpenSteam}
							query={submitted}
							label={t("gaming.storeSearchUnavailable")}
							action={t("gaming.storeOpenInSteam")}
						/>
					) : search.isFetching ? (
						<p className="font-body text-body-sm text-on-surface-variant">
							{t("gaming.searching")}
						</p>
					) : data?.unavailable ? (
						<StoreUnavailable
							canOpenSteam={canOpenSteam}
							query={submitted}
							label={t("gaming.storeSearchUnavailable")}
							action={t("gaming.storeOpenInSteam")}
						/>
					) : data && results.length === 0 ? (
						<StoreEmpty
							canOpenSteam={canOpenSteam}
							query={submitted}
							label={t("gaming.storeSearchEmpty")}
							action={t("gaming.storeOpenInSteam")}
						/>
					) : (
						<>
							<p className="mb-2 font-label text-label-sm uppercase tracking-widest text-on-surface-variant">
								{t("gaming.storeResultsCount", { count: results.length })}
							</p>
							<ul
								tabIndex={0}
								aria-label={t("gaming.storeResultsCount", {
									count: results.length,
								})}
								className="max-h-80 space-y-2 overflow-y-auto pe-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							>
								{results.map((result) => {
									const followed = followedIds.has(result.appId);
									const owned = ownedIds.has(result.appId);
									return (
										<li
											key={result.appId}
											className="flex flex-wrap items-center gap-3 rounded border border-outline-variant p-2"
										>
											{result.imageUrl && !imageErrors.has(result.appId) ? (
												<img
													src={result.imageUrl}
													alt=""
													loading="lazy"
													className="h-10 w-20 shrink-0 rounded object-cover"
													onError={() =>
														setImageErrors((current) => {
															const next = new Set(current);
															next.add(result.appId);
															return next;
														})
													}
												/>
											) : (
												<span className="flex h-10 w-20 shrink-0 items-center justify-center rounded bg-surface-container-high">
													<Icon name="sports_esports" className="text-[20px]" />
												</span>
											)}
											<div className="min-w-0 flex-1">
												<p className="truncate font-label text-label-md text-on-surface">
													{result.title}
												</p>
												<div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-on-tertiary-container">
													<span>
														{t("gaming.appIdShort", { id: result.appId })}
													</span>
													<span>
														{result.source === "steam-store"
															? t("gaming.storeSourceSteam")
															: t("gaming.storeSourceManual")}
													</span>
													{owned ? (
														<span className="rounded bg-surface-container-high px-1.5 py-0.5">
															{t("gaming.inSteamLibrary")}
														</span>
													) : null}
												</div>
											</div>
											<div className="flex items-center gap-2">
												{canOpenSteam ? (
													<Button
														variant="ghost"
														size="sm"
														icon="open_in_new"
														onClick={() => void openSteamApp(result.appId)}
														aria-label={t("gaming.localSearchInSteamHint")}
													>
														{t("gaming.localSearchInSteam")}
													</Button>
												) : null}
												<Button
													variant="secondary"
													size="sm"
													icon={followed ? "check" : "add"}
													disabled={followed || follow.isPending}
													onClick={() => follow.mutate(result)}
												>
													{followed
														? t("gaming.following")
														: t("gaming.follow")}
												</Button>
											</div>
										</li>
									);
								})}
							</ul>
						</>
					)}
					{data ? (
						<p className="mt-2 font-body text-body-sm text-on-tertiary-container">
							{data.attribution}
						</p>
					) : null}
				</div>
			</Reveal>
		</GhostCard>
	);
}

function StoreUnavailable({
	canOpenSteam,
	query,
	label,
	action,
}: {
	canOpenSteam: boolean;
	query: string;
	label: string;
	action: string;
}) {
	return (
		<div className="flex flex-col items-start gap-2">
			<p className="font-body text-body-sm text-error">{label}</p>
			{canOpenSteam ? (
				<Button
					variant="secondary"
					size="sm"
					icon="open_in_new"
					onClick={() => void openSteamStore()}
				>
					{action}
				</Button>
			) : (
				<StoreStoreLink query={query} label={action} />
			)}
		</div>
	);
}

function StoreEmpty({
	canOpenSteam,
	query,
	label,
	action,
}: {
	canOpenSteam: boolean;
	query: string;
	label: string;
	action: string;
}) {
	return (
		<div className="flex flex-col items-start gap-2">
			<p className="font-body text-body-sm text-on-surface-variant">{label}</p>
			{canOpenSteam ? (
				<Button
					variant="secondary"
					size="sm"
					icon="open_in_new"
					onClick={() => void openSteamStore()}
				>
					{action}
				</Button>
			) : (
				<StoreStoreLink query={query} label={action} />
			)}
		</div>
	);
}

/** Browser/LAN fallback: open the same query on Valve's public store page. */
function StoreStoreLink({ query, label }: { query: string; label: string }) {
	return (
		<a
			href={`https://store.steampowered.com/search/?term=${encodeURIComponent(
				query,
			)}`}
			target="_blank"
			rel="noreferrer noopener"
			className="font-label text-label-sm text-primary underline"
		>
			{label}
		</a>
	);
}
