import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DocsHelpButton } from "@/features/docs/DocsHelpButton.js";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import {
	deleteGamingImage,
	fetchGamingImages,
} from "@/features/gaming/gaming-api.js";
import { useGamingImage } from "@/features/gaming/use-gaming-image.js";
import {
	imageProgressLabel,
	imageProgressPercent,
} from "@/features/gaming/image-progress.js";
import type { ByteProgress } from "@/features/gaming/read-response-bytes.js";
import { downloadGamingImage } from "@/features/gaming/download-image.js";
import {
	ImagePreviewModal,
	type ImagePreviewTarget,
} from "@/features/gaming/ImagePreviewModal.js";
import type { GamingSavedImage } from "@vorynth/types";

/**
 * Saved patch-note images (v1.8.4) — user-owned images, kept apart from the
 * note cache. Each card shows its source (game + patch note) and jumps back to
 * that note in the reader, where the image preview opens again.
 */
export function GamingImagesPage() {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [deleteTarget, setDeleteTarget] = useState<GamingSavedImage | null>(
		null,
	);
	const [preview, setPreview] = useState<ImagePreviewTarget | null>(null);

	const images = useQuery({
		queryKey: ["gaming-images"],
		queryFn: fetchGamingImages,
		retry: false,
	});
	const list = images.data ?? [];

	const remove = useMutation({
		mutationFn: (id: string) => deleteGamingImage(id),
		onSuccess: () => {
			setDeleteTarget(null);
			void queryClient.invalidateQueries({ queryKey: ["gaming-images"] });
		},
	});

	const openNote = (image: GamingSavedImage) => {
		const params = new URLSearchParams({
			game: image.appId,
			note: image.noteId,
			image: image.sourceUrl,
			nonce: String(Date.now()),
		});
		navigate(`/gaming?${params.toString()}`);
	};

	return (
		<section className="mx-auto w-full max-w-max-content-width px-gutter py-12">
			<header className="mb-8 flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0">
					<Link
						to="/gaming"
						className="mb-3 inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-widest text-on-surface-variant transition-colors hover:text-primary"
					>
						<Icon name="arrow_back" className="text-[16px]" />
						{t("gaming.aiGoToGaming")}
					</Link>
					<h2 className="flex items-center gap-3 font-headline text-headline-lg text-primary dark:text-primary-fixed">
						<Icon name="photo_library" className="text-[32px]" />
						{t("gaming.imagesTitle")}
					</h2>
					<p className="mt-2 max-w-2xl font-body text-body-md text-on-surface-variant">
						{t("gaming.imagesHint")}
					</p>
				</div>
				<DocsHelpButton sectionId="gaming" />
			</header>

			{images.isLoading ? (
				<p className="font-body text-body-md text-on-surface-variant">
					{t("gaming.loading")}
				</p>
			) : images.isError ? (
				<GhostCard className="flex flex-col items-start gap-3">
					<p className="font-body text-body-md text-error">
						{t("gaming.notesError")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={() => void images.refetch()}
					>
						{t("gaming.retry")}
					</Button>
				</GhostCard>
			) : list.length === 0 ? (
				<GhostCard className="flex flex-col items-center gap-3 text-center">
					<Icon
						name="photo_library"
						className="text-[40px] text-on-tertiary-container"
					/>
					<h3 className="font-headline text-headline-md text-primary">
						{t("gaming.imagesEmptyTitle")}
					</h3>
					<p className="max-w-md font-body text-body-md text-on-surface-variant">
						{t("gaming.imagesEmptyBody")}
					</p>
				</GhostCard>
			) : (
				<>
					<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
						<p className="font-body text-body-sm text-on-surface-variant">
							{t("gaming.imagesCount", { count: list.length })}
						</p>
						<p className="font-body text-body-sm text-on-tertiary-container">
							{t("gaming.imagesStorageNote")}
						</p>
					</div>
					<ul
						aria-label={t("gaming.imagesTitle")}
						className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
					>
						{list.map((image) => (
							<SavedImageCard
								key={image.id}
								image={image}
								onOpen={() => openNote(image)}
								onPreview={() =>
									setPreview({
										noteId: image.noteId,
										noteTitle: image.noteTitle,
										noteUrl: image.noteUrl,
										gameTitle: image.gameTitle,
										url: image.sourceUrl,
									})
								}
								onDelete={() => setDeleteTarget(image)}
							/>
						))}
					</ul>
				</>
			)}

			<ImagePreviewModal target={preview} onClose={() => setPreview(null)} />

			<ConfirmDialog
				open={deleteTarget !== null}
				title={t("gaming.imagesDeleteTitle")}
				message={t("gaming.imagesDeleteMessage")}
				confirmLabel={t("gaming.imagesDelete")}
				cancelLabel={t("common.cancel")}
				icon="delete"
				danger
				confirming={remove.isPending}
				onConfirm={() => {
					if (deleteTarget) remove.mutate(deleteTarget.id);
				}}
				onCancel={() => setDeleteTarget(null)}
			/>
		</section>
	);
}

function SavedImageCard({
	image,
	onOpen,
	onPreview,
	onDelete,
}: {
	image: GamingSavedImage;
	onOpen: () => void;
	onPreview: () => void;
	onDelete: () => void;
}) {
	const { t, i18n } = useTranslation();
	const thumbnail = useGamingImage(image.fileUrl);
	const [downloading, setDownloading] = useState(false);
	const [downloadFailed, setDownloadFailed] = useState(false);
	const [downloadProgress, setDownloadProgress] = useState<ByteProgress | null>(
		null,
	);
	const thumbPercent = imageProgressPercent(thumbnail.loaded, thumbnail.total);

	const download = async () => {
		if (downloading) return;
		setDownloading(true);
		setDownloadFailed(false);
		setDownloadProgress({ loaded: 0, total: null });
		try {
			await downloadGamingImage({
				url: image.sourceUrl,
				gameTitle: image.gameTitle,
				noteTitle: image.noteTitle,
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

	return (
		<li className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low">
			{thumbnail.state === "error" ? (
				<div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-surface-container-high p-3 text-center">
					<Icon
						name="broken_image"
						className="text-[26px] text-on-tertiary-container"
					/>
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.imageLoadFailed")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={thumbnail.reload}
					>
						{t("gaming.imageReload")}
					</Button>
				</div>
			) : (
				<button
					type="button"
					onClick={onPreview}
					aria-label={t("gaming.imagesPreviewAria", {
						game: image.noteTitle,
					})}
					className="aspect-[16/9] w-full overflow-hidden bg-surface-container-high text-start transition-opacity hover:opacity-90 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
				>
					{thumbnail.src ? (
						<img
							src={thumbnail.src}
							alt={t("gaming.noteImageAlt", { game: image.noteTitle })}
							decoding="async"
							className="h-full w-full object-cover"
						/>
					) : (
						<span className="flex h-full w-full flex-col items-center justify-center gap-1 p-2 text-center">
							<Icon
								name="image"
								className="text-[26px] text-on-tertiary-container"
							/>
							<span className="font-mono text-[10px] text-on-surface-variant">
								{thumbnail.state === "idle"
									? t("gaming.imageLoading")
									: imageProgressLabel(thumbnail.loaded, thumbnail.total, t)}
							</span>
							{thumbPercent !== null ? (
								<span className="h-1 w-24 overflow-hidden rounded-full bg-surface-container-high">
									<span
										className="block h-full rounded-full bg-primary transition-[width]"
										style={{ width: `${thumbPercent}%` }}
									/>
								</span>
							) : null}
						</span>
					)}
				</button>
			)}
			<div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
				<p className="font-body text-body-sm text-on-surface-variant">
					{t("gaming.imageCreditLine", {
						game: image.gameTitle,
						note: image.noteTitle,
					})}
				</p>
				<p className="truncate font-label text-label-sm uppercase tracking-widest text-on-tertiary-container">
					{image.gameTitle}
				</p>
				<p className="line-clamp-2 font-label text-label-md text-on-surface">
					{image.noteTitle}
				</p>
				<p className="font-mono text-[11px] text-on-tertiary-container">
					{t("gaming.imagesSavedAt", {
						date: new Date(image.savedAt).toLocaleDateString(i18n.language, {
							year: "numeric",
							month: "short",
							day: "numeric",
						}),
					})}
				</p>
				<div className="mt-2 flex flex-wrap items-center gap-2">
					<Button
						variant="secondary"
						size="sm"
						icon={downloading ? "hourglass_top" : "download"}
						onClick={download}
						disabled={downloading}
					>
						{t("media.download")}
					</Button>
					<Button
						variant="secondary"
						size="sm"
						icon="open_in_new"
						onClick={onOpen}
					>
						{t("gaming.imagesOpenNote")}
					</Button>
					<Button variant="ghost" size="sm" icon="delete" onClick={onDelete}>
						{t("gaming.imagesDelete")}
					</Button>
				</div>
				{downloading && downloadProgress ? (
					<div className="mt-1">
						<p className="font-mono text-[10px] text-on-surface-variant">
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
							<span className="mt-0.5 block h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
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
				{downloadFailed ? (
					<p role="alert" className="font-body text-body-sm text-error">
						{t("media.downloadFailed")}
					</p>
				) : null}
			</div>
		</li>
	);
}
