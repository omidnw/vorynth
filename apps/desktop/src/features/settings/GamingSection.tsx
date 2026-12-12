import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import {
	PRICE_REGION_OPTIONS,
	localRegion,
	regionName,
} from "@/features/gaming/gaming-price-regions.js";
import {
	fetchSettings,
	patchSettings,
} from "@/features/history/history-api.js";
import { fetchPlugins, patchPlugin } from "@/features/plugins/plugins-api.js";
import { IMAGE_SAVE_TIP_ID } from "@/features/gaming/ImagePreviewModal.js";
import {
	clearGamingCache,
	deleteGamingData,
	disableSteamMode,
	enableSteamMode,
	fetchGamingStatus,
	fetchSteamLibrary,
	fetchSteamStatus,
	unfollowAllGamingGames,
} from "@/features/gaming/gaming-api.js";
import {
	useHasDismissedGamingTips,
	useRestoreGamingTips,
} from "@/features/gaming/GamingTip.js";
import type { AppSettings, GamingDataTarget } from "@vorynth/types";

/**
 * Gaming settings (v1.8.4) — an ordinary Settings card, no Developer Mode.
 *
 * The plugin ships ON and is switched here. Turning it off hides the Gaming
 * page + sidebar entry and stops its periodic requests, but keeps cached notes
 * and artwork on this device; "Clear cache" is the explicit removal control
 * (also available while the plugin is off).
 *
 * The optional local Steam mode is opt-in here: before opt-in only presence is
 * checked; after opt-in the engine reads `libraryfolders.vdf` and
 * `appmanifest_*.acf` only. Sign-in happens inside Steam — Vorynth never asks
 * for, detects, or controls it. Disconnecting returns to Public mode and keeps
 * every followed game and cached note.
 */
export function GamingSection() {
	const { t, i18n } = useTranslation();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [confirmClear, setConfirmClear] = useState(false);
	const [confirmDisconnect, setConfirmDisconnect] = useState(false);
	const [confirmUnfollowAll, setConfirmUnfollowAll] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState<GamingDataTarget | null>(
		null,
	);
	const location = useLocation();
	const localSteamRef = useRef<HTMLElement>(null);
	const [localSteamFocused, setLocalSteamFocused] = useState(false);
	const focusLocalSteam =
		new URLSearchParams(location.search).get("section") ===
		"gaming-local-steam";

	const { data: plugins } = useQuery({
		queryKey: ["plugins"],
		queryFn: fetchPlugins,
	});
	const plugin = plugins?.find((p) => p.id === "gaming");
	const enabled = plugin?.effectiveEnabled === true;

	const { data: settings } = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
	});
	const { data: status } = useQuery({
		queryKey: ["gaming-status"],
		queryFn: fetchGamingStatus,
	});
	const { data: steam, isError: steamUnavailable } = useQuery({
		queryKey: ["steam-status"],
		queryFn: fetchSteamStatus,
		enabled,
	});

	const invalidateLocal = () => {
		void queryClient.invalidateQueries({ queryKey: ["steam-status"] });
		void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
		void queryClient.invalidateQueries({ queryKey: ["steam-local-library"] });
		void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
	};

	const togglePlugin = useMutation({
		mutationFn: (on: boolean) => patchPlugin("gaming", { enabled: on }),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["plugins"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
		},
	});
	const patch = useMutation({
		mutationFn: (changes: Partial<AppSettings>) => patchSettings(changes),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["app-settings"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
		},
	});
	const clear = useMutation({
		mutationFn: clearGamingCache,
		onSuccess: () => {
			setConfirmClear(false);
			void queryClient.invalidateQueries({ queryKey: ["gaming-status"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-games"] });
		},
	});
	const enableSteam = useMutation({
		mutationFn: enableSteamMode,
		onSuccess: invalidateLocal,
	});
	const disableSteam = useMutation({
		mutationFn: disableSteamMode,
		onSuccess: () => {
			setConfirmDisconnect(false);
			invalidateLocal();
		},
	});
	const rescan = useMutation({
		mutationFn: () => fetchSteamLibrary(true),
		onSuccess: invalidateLocal,
	});
	const unfollowAll = useMutation({
		mutationFn: unfollowAllGamingGames,
		onSuccess: () => {
			setConfirmUnfollowAll(false);
			invalidateLocal();
			void queryClient.invalidateQueries({ queryKey: ["gaming-notes"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-history"] });
		},
	});
	const wipe = useMutation({
		mutationFn: (target: GamingDataTarget) => deleteGamingData(target),
		onSuccess: () => {
			setConfirmDelete(null);
			invalidateLocal();
			void queryClient.invalidateQueries({ queryKey: ["gaming-notes"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-history"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-images"] });
			void queryClient.invalidateQueries({ queryKey: ["steam-status"] });
			void queryClient.invalidateQueries({ queryKey: ["gaming-owned-cache"] });
		},
	});
	const gamingTips = useHasDismissedGamingTips();
	const restoreTips = useRestoreGamingTips();

	const autoRefresh = settings?.["gaming.autoRefresh"] !== false;
	const titleSearch = settings?.["gaming.titleSearch"] !== false;
	const cache = status?.cache;
	const localMode = steam?.mode === "local" && steam.optedIn;
	const saveImages = settings?.["gaming.saveNoteImages"] === true;
	const dismissedTips =
		(settings?.["ui.tipsDismissed"] as string[] | undefined) ?? [];
	const imageTipsDismissed = dismissedTips.includes(IMAGE_SAVE_TIP_ID);
	// Price region for the Game Details price table. Falls back to the system
	// region, then US, until the reader chooses one.
	const storedRegion = settings?.["gaming.priceRegion"];
	const priceRegion =
		typeof storedRegion === "string" && /^[A-Za-z]{2}$/.test(storedRegion)
			? storedRegion.toUpperCase()
			: (localRegion() ?? "US");
	const regionOptions = useMemo(() => {
		const codes = PRICE_REGION_OPTIONS.includes(priceRegion)
			? PRICE_REGION_OPTIONS
			: [priceRegion, ...PRICE_REGION_OPTIONS];
		return codes.map((code) => ({
			value: code,
			label: `${regionName(code, i18n.language)} · ${code}`,
		}));
	}, [priceRegion, i18n.language]);

	const flashTimer = useRef<number | null>(null);
	useEffect(() => {
		if (!focusLocalSteam) return;
		let cancelled = false;
		let attempts = 0;
		let focusTimer: number | null = null;
		// The local card mounts only after the plugin + section render. Retry
		// briefly so navigation works even when the plugin query resolves late.
		const tryFocus = () => {
			if (cancelled) return;
			const el = localSteamRef.current;
			if (!el) {
				attempts += 1;
				if (attempts < 80) {
					focusTimer = window.setTimeout(tryFocus, 50);
				}
				return;
			}
			el.scrollIntoView?.({ behavior: "smooth", block: "center" });
			el.focus({ preventScroll: true });
			setLocalSteamFocused(true);
			if (flashTimer.current !== null) {
				window.clearTimeout(flashTimer.current);
			}
			flashTimer.current = window.setTimeout(
				() => setLocalSteamFocused(false),
				3200,
			);
		};
		focusTimer = window.setTimeout(tryFocus, 0);
		return () => {
			cancelled = true;
			if (focusTimer !== null) window.clearTimeout(focusTimer);
			if (flashTimer.current !== null) {
				window.clearTimeout(flashTimer.current);
				flashTimer.current = null;
			}
		};
	}, [focusLocalSteam, location.key, enabled]);

	return (
		<GhostCard>
			<h3 className="mb-2 flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant">
				<Icon name="sports_esports" className="text-base" />
				{t("gaming.settingsTitle")}
			</h3>
			<p className="mb-4 font-body text-body-md text-on-surface-variant">
				{t("gaming.settingsHint")}
			</p>
			<div className="space-y-4">
				<Toggle
					icon="sports_esports"
					label={t("gaming.settingsEnable")}
					hint={t("gaming.settingsEnableHint")}
					checked={enabled}
					onChange={(on) => togglePlugin.mutate(on)}
				/>

				{enabled ? (
					<>
						<Toggle
							icon="schedule"
							label={t("gaming.settingsAutoRefresh")}
							hint={t("gaming.settingsAutoRefreshHint")}
							checked={autoRefresh}
							onChange={(on) => patch.mutate({ "gaming.autoRefresh": on })}
						/>
						{localMode ? (
							<p className="font-body text-body-sm text-on-surface-variant">
								{t("gaming.localOnlineNotes")}
							</p>
						) : (
							<Toggle
								icon="travel_explore"
								label={t("gaming.settingsTitleSearch")}
								hint={t("gaming.settingsTitleSearchHint")}
								checked={titleSearch}
								onChange={(on) => patch.mutate({ "gaming.titleSearch": on })}
							/>
						)}

						{/* v1.8.6 — the region whose Steam price the Details table shows. */}
						<div className="rounded border border-outline-variant p-3">
							<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
								<Icon name="payments" className="text-base" />
								{t("gaming.settingsPriceRegion")}
							</p>
							<p className="mt-1 font-body text-body-sm text-on-surface-variant">
								{t("gaming.settingsPriceRegionHint")}
							</p>
							<div className="mt-3">
								<Select
									value={priceRegion}
									onChange={(value) =>
										patch.mutate({ "gaming.priceRegion": value })
									}
									aria-label={t("gaming.settingsPriceRegion")}
									options={regionOptions}
									searchable
									searchPlaceholder={t("gaming.settingsPriceRegionSearch")}
									noResultsLabel={t("gaming.detailsPriceNoRegion")}
								/>
							</div>
						</div>

						{/* Optional local Steam mode — explicit opt-in, no login access.
						    Focus target for Gaming's setup recommendation. */}
						<section
							ref={localSteamRef}
							id="gaming-local-steam"
							tabIndex={-1}
							aria-labelledby="gaming-local-steam-title"
							className={`scroll-mt-24 rounded border border-outline-variant p-3 transition-shadow focus:outline-2 focus:outline-offset-2 focus:outline-primary ${
								localSteamFocused ? "ring-2 ring-primary" : ""
							}`}
						>
							<p
								id="gaming-local-steam-title"
								className="flex items-center gap-2 font-label text-label-md text-on-surface"
							>
								<Icon name="computer" className="text-base" />
								{t("gaming.localTitle")}
							</p>
							<p className="mt-1 font-body text-body-sm text-on-surface-variant">
								{t("gaming.localHint")}
							</p>

							{steamUnavailable ? (
								<p
									className="mt-2 font-body text-body-sm text-error"
									role="alert"
								>
									{t("gaming.localDesktopRequired")}
								</p>
							) : !steam ? (
								<p className="mt-2 font-body text-body-sm text-on-surface-variant">
									{t("gaming.loading")}
								</p>
							) : localMode ? (
								<div className="mt-3 space-y-2">
									<p className="font-label text-label-md text-primary">
										{t("gaming.localUsing")}
									</p>
									{!steam.detected ? (
										<p className="font-body text-body-sm text-error">
											{t("gaming.localNotDetected")}
										</p>
									) : null}
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localApps", {
											apps: steam.apps,
											libraries: steam.libraries,
										})}
									</p>
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localNote")}
									</p>
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localSignInNote")}
									</p>
									<div className="flex flex-wrap items-center gap-2 pt-1">
										<Button
											variant="secondary"
											size="sm"
											icon="refresh"
											onClick={() => rescan.mutate()}
											disabled={rescan.isPending}
										>
											{rescan.isPending
												? t("gaming.localRescan")
												: t("gaming.localRescan")}
										</Button>
										<Button
											variant="ghost"
											size="sm"
											icon="logout"
											onClick={() => setConfirmDisconnect(true)}
											disabled={disableSteam.isPending}
										>
											{t("gaming.localDisconnect")}
										</Button>
									</div>
								</div>
							) : (
								<div className="mt-2 space-y-2">
									<p className="font-body text-body-sm text-on-surface-variant">
										{steam.detected
											? t("gaming.localDetected")
											: t("gaming.localNotDetected")}
									</p>
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localSignInNote")}
									</p>
									{steam.detected ? (
										<>
											<Button
												variant="secondary"
												size="sm"
												icon="computer"
												onClick={() => enableSteam.mutate()}
												disabled={enableSteam.isPending}
											>
												{t("gaming.localUse")}
											</Button>
											{enableSteam.isError ? (
												<p
													className="font-body text-body-sm text-error"
													role="alert"
												>
													{t("gaming.localNotDetected")}
												</p>
											) : null}
										</>
									) : (
										<>
											<p className="font-body text-body-sm text-on-surface-variant">
												{t("gaming.localInstallHint")}
											</p>
											<a
												href="https://store.steampowered.com/about/"
												target="_blank"
												rel="noreferrer noopener"
												className="inline-block font-label text-label-sm text-primary underline"
											>
												{t("gaming.localInstallLink")}
											</a>
										</>
									)}
									<p className="font-body text-body-sm text-on-surface-variant">
										{t("gaming.localNote")}
									</p>
								</div>
							)}
						</section>

						<div className="rounded border border-outline-variant p-3">
							<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
								<Icon name="photo_library" className="text-base" />
								{t("gaming.settingsSavedImagesTitle")}
							</p>
							<p className="mt-1 font-body text-body-sm text-on-surface-variant">
								{t("gaming.settingsSavedImagesHint")}
							</p>
							<div className="mt-3">
								<Toggle
									icon="download"
									label={t("gaming.settingsSaveImages")}
									hint={t("gaming.settingsSaveImagesHint")}
									checked={saveImages}
									onChange={(on) =>
										patch.mutate({ "gaming.saveNoteImages": on })
									}
								/>
							</div>
							<div className="mt-3 flex flex-wrap items-center gap-2">
								<Button
									variant="secondary"
									size="sm"
									icon="photo_library"
									onClick={() => navigate("/gaming/images")}
								>
									{t("gaming.settingsOpenSavedImages")}
								</Button>
								{imageTipsDismissed ? (
									<Button
										variant="ghost"
										size="sm"
										icon="tips_and_updates"
										onClick={() =>
											patch.mutate({
												"ui.tipsDismissed": dismissedTips.filter(
													(id) => id !== IMAGE_SAVE_TIP_ID,
												),
											})
										}
									>
										{t("gaming.settingsResetImageTips")}
									</Button>
								) : null}
							</div>
							{imageTipsDismissed ? (
								<p className="mt-1 font-body text-body-sm text-on-tertiary-container">
									{t("gaming.settingsResetImageTipsHint")}
								</p>
							) : null}
						</div>
					</>
				) : (
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.settingsDisabledNote")}
					</p>
				)}

				<div className="rounded border border-outline-variant p-3">
					<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
						<Icon name="database" className="text-base" />
						{t("gaming.settingsCache")}
					</p>
					<p className="mt-1 font-body text-body-sm text-on-surface-variant">
						{cache
							? t("gaming.settingsCacheStats", {
									games: cache.games,
									notes: cache.notes,
									files: cache.artworkFiles,
									size: formatBytes(cache.artworkBytes),
								})
							: t("gaming.loading")}
					</p>
					{status ? (
						<p className="mt-1 font-body text-body-sm text-on-surface-variant">
							{t("gaming.settingsRetention", {
								days: status.limits.retentionDays,
								max: status.limits.maxArtworkFiles,
							})}
						</p>
					) : null}
					<Button
						variant="secondary"
						size="sm"
						icon="delete"
						className="mt-3"
						onClick={() => setConfirmClear(true)}
						disabled={clear.isPending}
					>
						{clear.isPending
							? t("gaming.clearing")
							: t("gaming.settingsClearCache")}
					</Button>
				</div>

				{/* v1.8.5 — explicit housekeeping: unfollow everything, delete each
				    Gaming data class separately, or wipe the plugin's data at once. */}
				<div className="rounded border border-outline-variant p-3">
					<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
						<Icon name="cleaning_services" className="text-base" />
						{t("gaming.settingsDataTitle")}
					</p>
					<p className="mt-1 font-body text-body-sm text-on-surface-variant">
						{t("gaming.settingsDataHint")}
					</p>

					<div className="mt-3 flex flex-wrap items-center gap-2">
						<Button
							variant="secondary"
							size="sm"
							icon="remove_circle"
							onClick={() => setConfirmUnfollowAll(true)}
							disabled={unfollowAll.isPending || (cache?.games ?? 0) === 0}
						>
							{t("gaming.settingsUnfollowAll")}
						</Button>
						<Button
							variant="ghost"
							size="sm"
							icon="history"
							onClick={() => setConfirmDelete("history")}
							disabled={wipe.isPending}
						>
							{t("gaming.settingsDeleteHistory")}
						</Button>
						<Button
							variant="ghost"
							size="sm"
							icon="photo_library"
							onClick={() => setConfirmDelete("images")}
							disabled={wipe.isPending}
						>
							{t("gaming.settingsDeleteImages")}
						</Button>
						<Button
							variant="ghost"
							size="sm"
							icon="library_books"
							onClick={() => setConfirmDelete("owned")}
							disabled={wipe.isPending}
						>
							{t("gaming.settingsDeleteOwned")}
						</Button>
					</div>

					<div className="mt-3 flex flex-wrap items-center gap-2">
						<Button
							variant="secondary"
							size="sm"
							icon="delete_forever"
							onClick={() => setConfirmDelete("all")}
							disabled={wipe.isPending}
							className="text-error"
						>
							{t("gaming.settingsDeleteAll")}
						</Button>
						{gamingTips ? (
							<Button
								variant="ghost"
								size="sm"
								icon="tips_and_updates"
								onClick={restoreTips.restore}
								disabled={restoreTips.pending}
							>
								{t("gaming.settingsResetTips")}
							</Button>
						) : null}
					</div>
					{wipe.isSuccess ? (
						<p
							className="mt-2 font-body text-body-sm text-primary"
							role="status"
						>
							{t("gaming.settingsDeleteDone")}
						</p>
					) : null}
					{wipe.isError ? (
						<p className="mt-2 font-body text-body-sm text-error" role="alert">
							{t("gaming.settingsDeleteFailed")}
						</p>
					) : null}
				</div>
			</div>

			<ConfirmDialog
				open={confirmClear}
				title={t("gaming.settingsClearTitle")}
				message={t("gaming.settingsClearMessage")}
				confirmLabel={t("gaming.settingsClearCache")}
				cancelLabel={t("common.cancel")}
				icon="delete"
				danger
				confirming={clear.isPending}
				onConfirm={() => clear.mutate()}
				onCancel={() => setConfirmClear(false)}
			/>

			<ConfirmDialog
				open={confirmDisconnect}
				title={t("gaming.localDisconnectTitle")}
				message={t("gaming.localDisconnectMessage")}
				confirmLabel={t("gaming.localDisconnect")}
				cancelLabel={t("common.cancel")}
				icon="logout"
				danger
				confirming={disableSteam.isPending}
				onConfirm={() => disableSteam.mutate()}
				onCancel={() => setConfirmDisconnect(false)}
			/>

			<ConfirmDialog
				open={confirmUnfollowAll}
				title={t("gaming.settingsUnfollowAllTitle")}
				message={t("gaming.settingsUnfollowAllMessage")}
				confirmLabel={t("gaming.settingsUnfollowAll")}
				cancelLabel={t("common.cancel")}
				icon="remove_circle"
				danger
				confirming={unfollowAll.isPending}
				onConfirm={() => unfollowAll.mutate()}
				onCancel={() => setConfirmUnfollowAll(false)}
			/>

			<ConfirmDialog
				open={confirmDelete !== null}
				title={
					confirmDelete === "all"
						? t("gaming.settingsDeleteAllTitle")
						: t("gaming.settingsDeleteTitle")
				}
				message={
					confirmDelete === "all"
						? t("gaming.settingsDeleteAllMessage")
						: t(`gaming.settingsDeleteMessage_${confirmDelete ?? "history"}`)
				}
				confirmLabel={
					confirmDelete === "all"
						? t("gaming.settingsDeleteAll")
						: t("gaming.settingsDeleteConfirm")
				}
				cancelLabel={t("common.cancel")}
				icon="delete_forever"
				danger
				confirming={wipe.isPending}
				onConfirm={() => {
					if (confirmDelete) wipe.mutate(confirmDelete);
				}}
				onCancel={() => setConfirmDelete(null)}
			/>
		</GhostCard>
	);
}

function formatBytes(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
