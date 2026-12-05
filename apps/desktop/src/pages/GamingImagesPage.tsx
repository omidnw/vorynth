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
import { useGamingArtwork } from "@/features/gaming/use-gaming-artwork.js";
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
								onDelete={() => setDeleteTarget(image)}
							/>
						))}
					</ul>
				</>
			)}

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
	onDelete,
}: {
	image: GamingSavedImage;
	onOpen: () => void;
	onDelete: () => void;
}) {
	const { t, i18n } = useTranslation();
	const thumbnail = useGamingArtwork(image.fileUrl);

	return (
		<li className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-low">
			<div className="aspect-[16/9] w-full overflow-hidden bg-surface-container-high">
				{thumbnail ? (
					<img
						src={thumbnail}
						alt={t("gaming.noteImageAlt", { game: image.noteTitle })}
						loading="lazy"
						decoding="async"
						className="h-full w-full object-cover"
					/>
				) : (
					<span className="flex h-full w-full items-center justify-center text-on-tertiary-container">
						<Icon name="image" className="text-[32px]" />
					</span>
				)}
			</div>
			<div className="flex min-w-0 flex-1 flex-col gap-1 p-3">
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
						icon="open_in_new"
						onClick={onOpen}
					>
						{t("gaming.imagesOpenNote")}
					</Button>
					<Button variant="ghost" size="sm" icon="delete" onClick={onDelete}>
						{t("gaming.imagesDelete")}
					</Button>
				</div>
			</div>
		</li>
	);
}
