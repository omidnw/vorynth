import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Reveal } from "@/components/ui/Reveal";
import {
	clearOwnedGamesCache,
	fetchCachedOwnedGames,
	fetchOwnedGames,
	fetchSteamLibrary,
	followGamingGame,
	importSteamGames,
} from "@/features/gaming/gaming-api.js";
import {
	clearSavedSteamApiKey,
	loadSavedSteamApiKey,
	saveSteamApiKey,
} from "@/features/gaming/steam-credentials.js";
import type {
	SteamLocalAccount,
	SteamLocalApp,
	SteamOwnedGame,
	SteamOwnedGamesInput,
} from "@vorynth/types";

/**
 * My Library (v1.8.4) — installed games from the opted-in local Steam scan,
 * plus (after the optional account-library lookup) the games visible in the
 * account's Steam library. The panel is collapsed by default so it stays a
 * compact secondary tool; expanding it reveals the import/list area.
 *
 * The search covers the ENTIRE installed list and the account library before
 * slicing to 3 rows. Installed games import through the local-only path;
 * account-library games that are not installed can be followed explicitly via
 * the Steam Store metadata path. GetOwnedGames proves library membership, never
 * a purchase — those rows are labelled "In Steam Library", never "Purchased".
 *
 * Credentials live in component state for the request and are sent to the
 * local engine over the guarded desktop capability.
 */
export function LocalSteamPanel({
	onImported,
	ownedIds,
	onOwnedChange,
	followedIds,
	steamAccount,
}: {
	onImported: () => void;
	ownedIds: Set<string>;
	onOwnedChange: (ids: string[]) => void;
	followedIds: Set<string>;
	/** Last-used local Steam account, detected by the engine (authorized only). */
	steamAccount: SteamLocalAccount | null;
}) {
	const { t, i18n } = useTranslation();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [term, setTerm] = useState("");
	const [selected, setSelected] = useState<string[]>([]);
	const [visibleCount, setVisibleCount] = useState(3);
	const [apiKey, setApiKey] = useState("");
	const [steamId, setSteamId] = useState("");
	const [savedKey, setSavedKey] = useState(() => loadSavedSteamApiKey());
	const [rememberKey, setRememberKey] = useState(true);
	const [showAdvanced, setShowAdvanced] = useState(false);

	useEffect(() => {
		setVisibleCount(3);
	}, [term]);

	const library = useQuery({
		queryKey: ["steam-local-library"],
		queryFn: () => fetchSteamLibrary(),
		retry: false,
	});

	const detectedSteamId = steamAccount?.steamId64 ?? "";
	// Cached account library — served locally, no Valve request and no key.
	const cachedOwned = useQuery({
		queryKey: ["gaming-owned-cache", detectedSteamId],
		queryFn: () => fetchCachedOwnedGames(detectedSteamId),
		enabled: Boolean(detectedSteamId),
		retry: false,
	});

	const loadOwned = useMutation({
		mutationFn: (credentials: SteamOwnedGamesInput) =>
			fetchOwnedGames(credentials),
		onSuccess: (result, variables) => {
			onOwnedChange(result.appIds);
			void queryClient.invalidateQueries({
				queryKey: ["gaming-owned-cache", variables.steamId],
			});
			const submitted = variables.apiKey.trim();
			if (rememberKey && submitted && submitted !== savedKey) {
				// Only remember a key that Valve accepted.
				if (saveSteamApiKey(submitted)) setSavedKey(submitted);
			}
		},
	});
	const clearOwned = useMutation({
		mutationFn: (targetSteamId: string) => clearOwnedGamesCache(targetSteamId),
		onSuccess: () => {
			loadOwned.reset();
			onOwnedChange([]);
			void queryClient.invalidateQueries({
				queryKey: ["gaming-owned-cache"],
			});
		},
	});
	const owned = loadOwned.data ?? cachedOwned.data ?? null;
	// Hydrate "In Steam Library" badges from the cached list on open.
	useEffect(() => {
		if (loadOwned.data) return;
		if (cachedOwned.data) onOwnedChange(cachedOwned.data.appIds);
	}, [cachedOwned.data, loadOwned.data, onOwnedChange]);
	const effectiveKey = apiKey.trim() || savedKey;
	const effectiveSteamId = steamId.trim() || detectedSteamId;
	const canLoadOwned =
		Boolean(effectiveKey && effectiveSteamId) && !loadOwned.isPending;
	const submitOwned = () => {
		if (!canLoadOwned) return;
		loadOwned.mutate({ apiKey: effectiveKey, steamId: effectiveSteamId });
	};
	const forgetSavedKey = () => {
		clearSavedSteamApiKey();
		setSavedKey("");
		setApiKey("");
		loadOwned.reset();
		onOwnedChange([]);
	};
	const all = library.data ?? [];
	const ownedGames = owned?.games ?? [];
	const accountOnly = useMemo(() => {
		const installed = new Set(all.map((app) => app.appId));
		return ownedGames
			.filter((game) => !installed.has(game.appId))
			.sort((a, b) => (a.name || a.appId).localeCompare(b.name || b.appId));
	}, [ownedGames, all]);
	const summary = library.isLoading
		? t("gaming.loading")
		: library.isError
			? t("gaming.localNotEnabled")
			: t("gaming.libraryInstalledCount", { count: all.length });
	const query = term.trim().toLowerCase();

	type Row =
		| { kind: "installed"; app: SteamLocalApp }
		| { kind: "owned"; game: SteamOwnedGame };
	const combined: Row[] = useMemo(
		() => [
			...all.map((app) => ({ kind: "installed" as const, app })),
			...accountOnly.map((game) => ({ kind: "owned" as const, game })),
		],
		[all, accountOnly],
	);
	// Search the full installed + account library BEFORE slicing.
	const filtered = useMemo(() => {
		if (!query) return combined;
		return combined.filter((row) =>
			row.kind === "installed"
				? row.app.name.toLowerCase().includes(query) ||
					row.app.appId.includes(query)
				: (row.game.name || row.game.appId).toLowerCase().includes(query) ||
					row.game.appId.includes(query),
		);
	}, [combined, query]);
	const visible = filtered.slice(0, visibleCount);
	const selectedSet = new Set(selected);
	const searchLabel =
		ownedGames.length > 0
			? t("gaming.localSearchCombinedPlaceholder")
			: t("gaming.localSearchPlaceholder");

	const toggle = (app: SteamLocalApp) => {
		setSelected((current) =>
			current.includes(app.appId)
				? current.filter((id) => id !== app.appId)
				: [...current, app.appId],
		);
	};
	const selectAllVisible = () => {
		const ids = visible
			.filter(
				(row): row is { kind: "installed"; app: SteamLocalApp } =>
					row.kind === "installed" && !row.app.imported,
			)
			.map((row) => row.app.appId);
		setSelected((current) => {
			const currentSet = new Set(current);
			const allSelected =
				ids.length > 0 && ids.every((id) => currentSet.has(id));
			// Toggle only the visible rows so selections made in other searches
			// survive.
			if (allSelected) return current.filter((id) => !ids.includes(id));
			const next = new Set(current);
			for (const id of ids) next.add(id);
			return [...next];
		});
	};

	const importGames = useMutation({
		mutationFn: (ids: string[]) => importSteamGames(ids),
		onSuccess: () => {
			setSelected([]);
			void queryClient.invalidateQueries({ queryKey: ["steam-local-library"] });
			onImported();
		},
	});

	const followOwned = useMutation({
		mutationFn: (game: SteamOwnedGame) =>
			followGamingGame({
				appId: game.appId,
				source: "store",
				...(game.name ? { title: game.name } : {}),
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["steam-local-library"] });
			onImported();
		},
	});

	return (
		<section
			aria-labelledby="local-steam-title"
			className="rounded-xl border border-outline-variant bg-surface-container-low"
		>
			<div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
				<div className="min-w-0">
					<h3
						id="local-steam-title"
						className="flex flex-wrap items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant"
					>
						<Icon name="folder_open" className="text-base" />
						{t("gaming.myLibraryTitle")}
						<span className="rounded bg-surface-container-high px-1.5 py-0.5 font-label text-[10px] tracking-wider text-on-surface-variant">
							{t("gaming.localModeBadge")}
						</span>
					</h3>
					<p className="mt-1 font-body text-body-sm text-on-surface-variant">
						{summary}
					</p>
				</div>
				<Button
					variant="ghost"
					size="sm"
					icon={open ? "expand_less" : "expand_more"}
					aria-expanded={open}
					aria-controls="local-steam-body"
					onClick={() => setOpen((value) => !value)}
				>
					{open ? t("gaming.libraryHide") : t("gaming.libraryExpand")}
				</Button>
			</div>

			<Reveal open={open} enter="animate-fade-in" exit="animate-fade-out">
				<div
					id="local-steam-body"
					className="border-t border-outline-variant px-4 py-4"
				>
					<p className="mb-3 font-body text-body-sm text-on-surface-variant">
						{t("gaming.localInstalledNote")}
					</p>
					<p className="mb-3 font-body text-body-sm text-on-tertiary-container">
						{t("gaming.localArtworkNote")}
					</p>

					<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
						<p className="font-body text-body-sm text-on-surface-variant">
							{owned && ownedGames.length > 0
								? t("gaming.localCombinedCount", {
										installed: all.length,
										account: accountOnly.length,
										shown: visible.length,
										total: filtered.length,
									})
								: t("gaming.myLibraryCount", {
										total: all.length,
										shown: visible.length,
									})}
						</p>
						<Button
							variant="ghost"
							size="sm"
							icon="refresh"
							onClick={() => void library.refetch()}
							disabled={library.isFetching}
						>
							{t("gaming.localRescan")}
						</Button>
					</div>

					<div className="mb-3">
						<Input
							icon="search"
							value={term}
							onChange={(event) => setTerm(event.target.value)}
							placeholder={searchLabel}
							aria-label={searchLabel}
						/>
					</div>

					{library.isLoading ? (
						<p className="font-body text-body-md text-on-surface-variant">
							{t("gaming.loading")}
						</p>
					) : library.isError ? (
						<p className="font-body text-body-md text-error">
							{t("gaming.localNotEnabled")}
						</p>
					) : filtered.length === 0 ? (
						<div className="flex flex-col items-start gap-2">
							<p className="font-body text-body-md text-on-surface-variant">
								{query
									? t("gaming.localSearchEmpty")
									: t("gaming.localNoGames")}
							</p>
							{query ? (
								<Button variant="ghost" size="sm" onClick={() => setTerm("")}>
									{t("gaming.localClear")}
								</Button>
							) : null}
						</div>
					) : (
						<>
							<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
								<p className="font-body text-body-sm text-on-surface-variant">
									{t("gaming.localSelected", { count: selected.length })}
								</p>
								<Button variant="ghost" size="sm" onClick={selectAllVisible}>
									{t("gaming.localSelectAll")}
								</Button>
							</div>
							<ul
								aria-label={t("gaming.localImportListAria")}
								className="space-y-1 rounded border border-outline-variant p-2"
							>
								{visible.map((row) =>
									row.kind === "installed" ? (
										<li key={`installed:${row.app.appId}`}>
											<label className="flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 hover:bg-surface-container-high">
												<input
													type="checkbox"
													checked={
														row.app.imported || selectedSet.has(row.app.appId)
													}
													disabled={row.app.imported}
													onChange={() => toggle(row.app)}
													className="h-4 w-4 accent-primary"
												/>
												<span className="min-w-0 flex-1">
													<span className="block truncate font-label text-label-md text-on-surface">
														{row.app.name}
													</span>
													<span className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-on-tertiary-container">
														<span>
															{t("gaming.appIdShort", {
																id: row.app.appId,
															})}
														</span>
														<Badge label={t("gaming.localInstalled")} />
														{row.app.imported ? (
															<Badge label={t("gaming.following")} />
														) : null}
														{ownedIds.has(row.app.appId) ? (
															<Badge label={t("gaming.inSteamLibrary")} />
														) : null}
													</span>
												</span>
											</label>
										</li>
									) : (
										<li key={`owned:${row.game.appId}`}>
											<div className="flex flex-wrap items-center gap-3 rounded px-2 py-1.5">
												<Icon
													name="library_books"
													className="text-[18px] text-on-tertiary-container"
												/>
												<span className="min-w-0 flex-1">
													<span className="block truncate font-label text-label-md text-on-surface">
														{row.game.name ||
															t("gaming.appIdShort", {
																id: row.game.appId,
															})}
													</span>
													<span className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-on-tertiary-container">
														<span>
															{t("gaming.appIdShort", {
																id: row.game.appId,
															})}
														</span>
														<Badge label={t("gaming.inSteamLibrary")} />
														{followedIds.has(row.game.appId) ? (
															<Badge label={t("gaming.following")} />
														) : null}
													</span>
												</span>
												<Button
													variant="secondary"
													size="sm"
													icon={
														followedIds.has(row.game.appId) ? "check" : "add"
													}
													disabled={
														followedIds.has(row.game.appId) ||
														(followOwned.isPending &&
															followOwned.variables?.appId === row.game.appId)
													}
													onClick={() => followOwned.mutate(row.game)}
												>
													{followedIds.has(row.game.appId)
														? t("gaming.following")
														: t("gaming.follow")}
												</Button>
											</div>
										</li>
									),
								)}
							</ul>
							{visible.length < filtered.length ? (
								<div className="mt-2 flex flex-wrap items-center gap-2">
									<Button
										variant="ghost"
										size="sm"
										onClick={() => setVisibleCount(filtered.length)}
									>
										{t("gaming.myLibraryShowAll", {
											count: filtered.length,
										})}
									</Button>
								</div>
							) : null}
							<div className="mt-3 flex flex-wrap items-center gap-3">
								<Button
									icon="download"
									onClick={() => importGames.mutate(selected)}
									disabled={selected.length === 0 || importGames.isPending}
								>
									{importGames.isPending
										? t("gaming.localImporting")
										: t("gaming.localImport")}
								</Button>
								{importGames.data ? (
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localImportDone", {
											imported: importGames.data.imported,
											skipped: importGames.data.skipped,
										})}
									</p>
								) : null}
								{importGames.isError ? (
									<p className="font-body text-body-sm text-error" role="alert">
										{t("gaming.localNotEnabled")}
									</p>
								) : null}
							</div>
						</>
					)}

					{/* Optional documented GetOwnedGames. The key is request-scoped and
					    remembered only with explicit consent, in the desktop webview. */}
					<div className="mt-4 rounded border border-outline-variant p-3">
						<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
							<Icon name="key" className="text-base" />
							{t("gaming.ownedTitle")}
						</p>
						<p className="mt-1 font-body text-body-sm text-on-surface-variant">
							{t("gaming.ownedHint")}
						</p>

						{steamAccount ? (
							<p className="mt-3 flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface">
								<Icon
									name="account_circle"
									className="text-[18px] text-on-tertiary-container"
								/>
								{t("gaming.ownedAccountLabel", {
									name: steamAccount.personaName,
								})}
								<span className="font-mono text-[11px] text-on-tertiary-container">
									{t("gaming.ownedAccountId", { id: steamAccount.steamId64 })}
								</span>
							</p>
						) : (
							<p className="mt-3 font-body text-body-sm text-on-surface-variant">
								{t("gaming.ownedNoAccount")}{" "}
								<button
									type="button"
									onClick={() => setShowAdvanced(true)}
									className="font-label text-label-sm text-primary underline"
								>
									{t("gaming.ownedUseAdvanced")}
								</button>
							</p>
						)}

						{savedKey && !showAdvanced ? (
							<div className="mt-3 flex flex-wrap items-center gap-2">
								<span className="font-body text-body-sm text-on-surface-variant">
									{t("gaming.ownedSavedKey")}
								</span>
								<Button variant="ghost" size="sm" onClick={forgetSavedKey}>
									{t("gaming.ownedForgetKey")}
								</Button>
							</div>
						) : (
							<div className="mt-3">
								<Input
									type="password"
									autoComplete="off"
									value={apiKey}
									onChange={(event) => setApiKey(event.target.value)}
									placeholder={t("gaming.ownedApiKey")}
									aria-label={t("gaming.ownedApiKey")}
								/>
								<p className="mt-1 font-body text-body-sm text-on-tertiary-container">
									{t("gaming.ownedGetKeyHint")}{" "}
									<a
										href="https://steamcommunity.com/dev/apikey"
										target="_blank"
										rel="noreferrer noopener"
										className="text-primary underline"
									>
										{t("gaming.ownedGetKey")}
									</a>
								</p>
								<label className="mt-2 flex items-start gap-2 font-body text-body-sm text-on-surface">
									<input
										type="checkbox"
										checked={rememberKey}
										onChange={(event) => setRememberKey(event.target.checked)}
										className="mt-1 h-4 w-4 accent-primary"
									/>
									<span>
										{t("gaming.ownedRememberKey")}
										<span className="mt-0.5 block font-body text-body-sm text-on-tertiary-container">
											{t("gaming.ownedRememberHint")}
										</span>
									</span>
								</label>
							</div>
						)}

						<div className="mt-3 flex flex-wrap items-center gap-2">
							<Button
								variant="secondary"
								size="sm"
								icon={owned ? "refresh" : "download"}
								onClick={submitOwned}
								disabled={!canLoadOwned}
							>
								{loadOwned.isPending
									? t("gaming.ownedLoading")
									: owned
										? t("gaming.ownedRefresh")
										: t("gaming.ownedLoad")}
							</Button>
							{owned ? (
								<>
									<span className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.ownedCount", { count: owned.count })}
									</span>
									<Button
										variant="ghost"
										size="sm"
										disabled={clearOwned.isPending}
										onClick={() =>
											clearOwned.mutate(
												loadOwned.variables?.steamId ?? effectiveSteamId,
											)
										}
									>
										{t("gaming.ownedClear")}
									</Button>
								</>
							) : null}
						</div>
						{owned?.fromCache && owned.fetchedAt ? (
							<p className="mt-1 font-body text-body-sm text-on-tertiary-container">
								{t("gaming.ownedCachedHint")} ·{" "}
								{t("gaming.ownedCachedAt", {
									date: new Date(owned.fetchedAt).toLocaleDateString(
										i18n.language,
										{ year: "numeric", month: "short", day: "numeric" },
									),
								})}
							</p>
						) : null}
						{owned ? (
							<>
								<p className="mt-2 font-body text-body-sm text-on-surface-variant">
									{t("gaming.ownedNote")}
								</p>
								<p className="mt-1 font-body text-body-sm text-on-tertiary-container">
									{t("gaming.localOwnedSearchHint")}
								</p>
							</>
						) : null}
						{loadOwned.isError ? (
							<p
								className="mt-2 font-body text-body-sm text-error"
								role="alert"
							>
								{t("gaming.ownedError")}
							</p>
						) : null}

						<button
							type="button"
							aria-expanded={showAdvanced}
							aria-controls="gaming-owned-advanced"
							onClick={() => setShowAdvanced((value) => !value)}
							className="mt-3 flex items-center gap-1 font-label text-label-sm text-on-surface-variant hover:text-primary"
						>
							<Icon
								name={showAdvanced ? "expand_less" : "expand_more"}
								className="text-[16px]"
							/>
							{t("gaming.ownedAdvanced")}
						</button>
						<Reveal
							open={showAdvanced}
							enter="animate-fade-in"
							exit="animate-fade-out"
						>
							<div
								id="gaming-owned-advanced"
								className="mt-2 rounded border border-outline-variant p-3"
							>
								<p className="mb-2 font-body text-body-sm text-on-surface-variant">
									{t("gaming.ownedAdvancedHint")}
								</p>
								<Input
									inputMode="numeric"
									autoComplete="off"
									value={steamId}
									onChange={(event) => setSteamId(event.target.value)}
									placeholder={t("gaming.ownedSteamId")}
									aria-label={t("gaming.ownedSteamId")}
								/>
							</div>
						</Reveal>
					</div>
				</div>
			</Reveal>
		</section>
	);
}

function Badge({ label }: { label: string }) {
	return (
		<span className="rounded bg-surface-container-high px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-surface-variant">
			{label}
		</span>
	);
}
