import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { ExternalLinkDialog } from "@/components/ui/ExternalLinkDialog.js";
import { Icon } from "@/components/ui/Icon";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useTextDirection } from "@/i18n";
import {
	deleteGamingImage,
	fetchGamingImages,
	saveGamingImage,
} from "@/features/gaming/gaming-api.js";
import { openSteamNote } from "@/features/gaming/steam-launch.js";
import { downloadGamingImage } from "@/features/gaming/download-image.js";
import { useGamingImage } from "@/features/gaming/use-gaming-image.js";
import {
	imageProgressLabel,
	imageProgressPercent,
} from "@/features/gaming/image-progress.js";
import type { ByteProgress } from "@/features/gaming/read-response-bytes.js";
import {
	fetchSettings,
	patchSettings,
} from "@/features/history/history-api.js";

/**
 * Patch-note image preview (v1.8.4).
 *
 * A Vorynth modal, never a browser tab: the full image from Steam's CDN, the
 * exact source (game + patch note), and explicit ownership controls. Saving is
 * opt-in — one image by hand, or auto-save if the user enabled it. The first
 * time, a small suggestion explains that and can be dismissed permanently; the
 * Settings toggle "Show image tips again" restores it.
 */

export interface ImagePreviewTarget {
	noteId: string;
	noteTitle: string;
	noteUrl: string;
	gameTitle: string;
	url: string;
}

/** Tip id persisted in `ui.tipsDismissed`. */
export const IMAGE_SAVE_TIP_ID = "gaming-note-image-save";

export function ImagePreviewModal({
	target,
	onClose,
	steamAvailable = false,
	allowSave = true,
	title,
	openLabel,
}: {
	/** Null closes the modal. */
	target: ImagePreviewTarget | null;
	onClose: () => void;
	/** Offer the note link inside the Steam client when it is available. */
	steamAvailable?: boolean;
	/** Screenshots can be previewed/downloaded but are not note images. */
	allowSave?: boolean;
	/** Override the header title (e.g. "Screenshots"). */
	title?: string;
	/** Label for the external source link (e.g. "Steam store"). */
	openLabel?: string;
}) {
	const { t } = useTranslation();
	const textDir = useTextDirection();
	const queryClient = useQueryClient();
	const closeRef = useRef<HTMLButtonElement>(null);
	const [externalUrl, setExternalUrl] = useState<string | null>(null);
	const [downloading, setDownloading] = useState(false);
	const [downloadFailed, setDownloadFailed] = useState(false);
	const [downloadProgress, setDownloadProgress] = useState<ByteProgress | null>(
		null,
	);

	useBodyScrollLock(Boolean(target));

	useEffect(() => {
		if (!target) return;
		closeRef.current?.focus({ preventScroll: true });
	}, [target?.noteId, target?.url]);

	useEffect(() => {
		if (!target) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [target, onClose]);

	const savedImages = useQuery({
		queryKey: ["gaming-images"],
		queryFn: fetchGamingImages,
		enabled: Boolean(target) && allowSave,
	});
	const settings = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
		enabled: Boolean(target),
	});
	const saved =
		savedImages.data?.find(
			(image) =>
				image.noteId === target?.noteId && image.sourceUrl === target?.url,
		) ?? null;
	// Prefer the local copy when the image is already kept: faster and offline.
	const preview = useGamingImage(
		saved?.fileUrl ?? target?.url ?? null,
		Boolean(target),
	);
	const broken = preview.state === "error";

	const invalidateSaved = () =>
		queryClient.invalidateQueries({ queryKey: ["gaming-images"] });

	const save = useMutation({
		mutationFn: () => {
			if (!target) throw new Error("no target");
			return saveGamingImage({ noteId: target.noteId, url: target.url });
		},
		onSuccess: invalidateSaved,
	});
	const remove = useMutation({
		mutationFn: (id: string) => deleteGamingImage(id),
		onSuccess: invalidateSaved,
	});
	const patchSettingsMutation = useMutation({
		mutationFn: (changes: Record<string, unknown>) => patchSettings(changes),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["app-settings"] }),
	});

	const dismissed =
		(settings.data?.["ui.tipsDismissed"] as string[] | undefined) ?? [];
	const autoSave = settings.data?.["gaming.saveNoteImages"] === true;
	const showTip =
		allowSave &&
		Boolean(target) &&
		!autoSave &&
		!dismissed.includes(IMAGE_SAVE_TIP_ID) &&
		!saved;

	if (!target) return null;

	const alwaysSave = () => {
		patchSettingsMutation.mutate({ "gaming.saveNoteImages": true });
		if (!saved && !save.isPending) save.mutate();
	};
	const download = async () => {
		if (!target || downloading) return;
		setDownloading(true);
		setDownloadFailed(false);
		setDownloadProgress({ loaded: 0, total: null });
		try {
			await downloadGamingImage({
				url: target.url,
				gameTitle: target.gameTitle,
				noteTitle: target.noteTitle,
				sourceLabel: `${t("attribution.source")}${t("gaming.sourceSteam")}`,
				dateLabel: `${t("media.viaVorynth")} · ${new Date().toLocaleDateString()}`,
				onProgress: setDownloadProgress,
			});
		} catch {
			setDownloadFailed(true);
		} finally {
			setDownloading(false);
			setDownloadProgress(null);
		}
	};
	const dismissTip = () => {
		patchSettingsMutation.mutate({
			"ui.tipsDismissed": [...dismissed, IMAGE_SAVE_TIP_ID],
		});
	};

	return (
		<div
			className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px] animate-fade-in sm:p-8"
			role="dialog"
			aria-modal="true"
			aria-labelledby="gaming-image-preview-title"
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
		>
			<div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container shadow-2xl animate-scale-in">
				<header className="flex items-start gap-3 border-b border-outline-variant px-5 py-4">
					<span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
						<Icon name="image" fill className="text-[18px]" />
					</span>
					<div className="min-w-0 flex-1">
						<h2
							id="gaming-image-preview-title"
							className="font-headline text-headline-sm text-on-surface"
						>
							{title ?? t("gaming.imagePreviewTitle")}
						</h2>
						<p
							className="mt-0.5 truncate font-body text-body-sm text-on-surface-variant"
							dir={textDir(`${target.gameTitle} ${target.noteTitle}`)}
						>
							{t("gaming.imageSourceLabel", {
								game: target.gameTitle,
								note: target.noteTitle,
							})}
						</p>
					</div>
					<button
						ref={closeRef}
						type="button"
						onClick={onClose}
						aria-label={t("gaming.imageClose")}
						className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-outline-variant text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
					>
						<Icon name="close" className="text-[18px]" />
					</button>
				</header>

				<p className="border-b border-outline-variant bg-surface-container-low px-5 py-2 font-body text-body-sm text-on-surface-variant">
					{t("gaming.imageCreditLine", {
						game: target.gameTitle,
						note: target.noteTitle,
					})}
				</p>
				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-surface-container-lowest p-3 sm:p-4">
					<div className="relative flex min-h-[12rem] items-center justify-center overflow-hidden rounded-lg border border-outline-variant bg-surface-container-low">
						{preview.state === "loading" || preview.state === "idle" ? (
							<>
								<span
									aria-hidden
									className="pointer-events-none absolute inset-0 animate-pulse bg-surface-container-high"
								/>
								<span className="relative flex flex-col items-center gap-2 p-4 text-center">
									<span className="font-mono text-[11px] text-on-surface-variant">
										{imageProgressLabel(preview.loaded, preview.total, t)}
									</span>
									{imageProgressPercent(preview.loaded, preview.total) !==
									null ? (
										<span className="h-1 w-40 overflow-hidden rounded-full bg-surface-container-high">
											<span
												className="block h-full rounded-full bg-primary transition-[width]"
												style={{
													width: `${imageProgressPercent(
														preview.loaded,
														preview.total,
													)}%`,
												}}
											/>
										</span>
									) : null}
								</span>
							</>
						) : broken ? (
							<div className="m-6 flex flex-col items-center gap-2 text-center">
								<Icon
									name="broken_image"
									className="text-[24px] text-on-tertiary-container"
								/>
								<p className="font-body text-body-md text-error">
									{t("gaming.imagePreviewError")}
								</p>
								<Button
									variant="secondary"
									size="sm"
									icon="refresh"
									onClick={preview.reload}
								>
									{t("gaming.imageReload")}
								</Button>
							</div>
						) : preview.src ? (
							<img
								src={preview.src}
								alt={t("gaming.noteImageAlt", { game: target.noteTitle })}
								referrerPolicy="no-referrer"
								decoding="async"
								className="block max-h-[68vh] w-auto max-w-full object-contain"
							/>
						) : null}
					</div>
				</div>

				{showTip ? (
					<div className="border-t border-outline-variant bg-surface-container-low px-5 py-3">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div className="min-w-0 flex-1">
								<p className="font-label text-label-md text-on-surface">
									{t("gaming.imageTipTitle")}
								</p>
								<p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
									{t("gaming.imageTipBody")}
								</p>
							</div>
							<div className="flex flex-wrap items-center gap-2">
								<Button
									variant="secondary"
									size="sm"
									icon="bookmark_add"
									onClick={alwaysSave}
									disabled={patchSettingsMutation.isPending}
								>
									{t("gaming.imageTipAlways")}
								</Button>
								<button
									type="button"
									onClick={dismissTip}
									disabled={patchSettingsMutation.isPending}
									className="font-label text-label-sm uppercase tracking-wider text-on-tertiary-container transition-colors hover:text-primary disabled:opacity-60"
								>
									{t("gaming.imageTipDismiss")}
								</button>
							</div>
						</div>
					</div>
				) : null}

				<footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant px-5 py-4">
					<div className="flex flex-wrap items-center gap-2">
						<Button
							variant="secondary"
							size="sm"
							icon={downloading ? "hourglass_top" : "download"}
							onClick={download}
							disabled={downloading || broken}
						>
							{t("media.download")}
						</Button>
						{allowSave ? (
							saved ? (
								<>
									<span className="flex items-center gap-1.5 font-label text-label-sm text-primary">
										<Icon name="check_circle" className="text-[16px]" />
										{t("gaming.imageSaved")}
									</span>
									<Button
										variant="ghost"
										size="sm"
										icon="delete"
										onClick={() => remove.mutate(saved.id)}
										disabled={remove.isPending}
									>
										{t("gaming.imageRemove")}
									</Button>
								</>
							) : (
								<Button
									variant="secondary"
									size="sm"
									icon="bookmark_add"
									onClick={() => save.mutate()}
									disabled={save.isPending || broken}
								>
									{save.isPending
										? t("gaming.imageSaving")
										: t("gaming.imageSave")}
								</Button>
							)
						) : null}
						<a
							href={target.noteUrl}
							onClick={(event) => {
								event.preventDefault();
								setExternalUrl(target.noteUrl);
							}}
							className="inline-flex items-center gap-1 font-label text-label-sm text-primary underline"
						>
							<Icon name="open_in_new" className="text-[16px]" />
							{openLabel ?? t("gaming.imageOpenSteam")}
						</a>
					</div>
					<Button variant="ghost" size="sm" onClick={onClose}>
						{t("gaming.imageCloseAction")}
					</Button>
				</footer>

				{downloading && downloadProgress ? (
					<div className="border-t border-outline-variant bg-surface-container-low px-5 py-2">
						<p className="font-mono text-[11px] text-on-surface-variant">
							{imageProgressLabel(
								downloadProgress.loaded,
								downloadProgress.total,
								t,
							)}
						</p>
						{imageProgressPercent(
							downloadProgress.loaded,
							downloadProgress.total,
						) !== null ? (
							<span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
								<span
									className="block h-full rounded-full bg-primary transition-[width]"
									style={{
										width: `${imageProgressPercent(
											downloadProgress.loaded,
											downloadProgress.total,
										)}%`,
									}}
								/>
							</span>
						) : null}
					</div>
				) : null}

				{downloadFailed || save.isError || remove.isError ? (
					<p
						role="alert"
						className="border-t border-outline-variant px-5 py-3 font-body text-body-sm text-error"
					>
						{downloadFailed
							? t("media.downloadFailed")
							: t("gaming.imageSaveError")}
					</p>
				) : null}
			</div>
			<ExternalLinkDialog
				url={externalUrl}
				onClose={() => setExternalUrl(null)}
				steamAvailable={steamAvailable}
				onOpenInSteam={openSteamNote}
			/>
		</div>
	);
}
