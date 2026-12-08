import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Button } from "@/components/ui/Button";
import { ExternalLinkDialog } from "@/components/ui/ExternalLinkDialog.js";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { fetchGamingGameDetails } from "@/features/gaming/gaming-api.js";
import { GamingTip, GAMING_TIP_IDS } from "@/features/gaming/GamingTip.js";
import {
	ImagePreviewModal,
	type ImagePreviewTarget,
} from "@/features/gaming/ImagePreviewModal.js";
import { useGamingImage } from "@/features/gaming/use-gaming-image.js";
import {
	imageProgressLabel,
	imageProgressPercent,
} from "@/features/gaming/image-progress.js";
import type { GamingGame } from "@vorynth/types";

/**
 * Game details (v1.8.5) — the public Steam Store `appdetails` payload for the
 * selected game: developer/publisher, release date, genres, platforms, price,
 * languages, screenshots and the store description. Fetched only when the
 * reader explicitly expands it (one bounded Steam request, cached by the
 * engine), so following a game never quietly downloads a store page.
 */
export function GameDetailsPanel({ game }: { game: GamingGame }) {
	const { t, i18n } = useTranslation();
	const [open, setOpen] = useState(false);
	const [externalUrl, setExternalUrl] = useState<string | null>(null);
	const [preview, setPreview] = useState<ImagePreviewTarget | null>(null);

	const details = useQuery({
		queryKey: ["gaming-details", game.appId],
		queryFn: () => fetchGamingGameDetails(game.appId),
		enabled: open,
		staleTime: 10 * 60_000,
		retry: false,
	});
	const data = details.data ?? null;

	const genres = useMemo(
		() => data?.genres ?? game.genres ?? [],
		[data?.genres, game.genres],
	);

	return (
		<div className="rounded-lg border border-outline-variant bg-surface-container-lowest">
			<div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
				<div className="min-w-0">
					<p className="font-label text-label-md text-on-surface">
						{t("gaming.detailsTitle")}
					</p>
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.detailsHint")}
					</p>
				</div>
				<Button
					variant="ghost"
					size="sm"
					icon={open ? "expand_less" : "info"}
					aria-expanded={open}
					aria-controls="gaming-game-details"
					onClick={() => setOpen((value) => !value)}
				>
					{open ? t("gaming.detailsHide") : t("gaming.detailsShow")}
				</Button>
			</div>

			<Reveal open={open} enter="animate-fade-in" exit="animate-fade-out">
				<div
					id="gaming-game-details"
					className="border-t border-outline-variant px-3 py-3"
				>
					<GamingTip
						id={GAMING_TIP_IDS.gameDetails}
						title={t("gaming.detailsTipTitle")}
						className="mb-3"
					>
						{t("gaming.detailsTipBody")}
					</GamingTip>
					{details.isLoading ? (
						<p className="font-body text-body-sm text-on-surface-variant">
							{t("gaming.detailsLoading")}
						</p>
					) : details.isError || (details.isFetched && !data) ? (
						<p className="font-body text-body-sm text-error">
							{t("gaming.detailsError")}
						</p>
					) : !data ? null : (
						<div className="space-y-3">
							{data.shortDescription ? (
								<p className="font-body text-body-md text-on-surface">
									{data.shortDescription}
								</p>
							) : null}

							<dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
								<Detail
									label={t("gaming.detailsType")}
									value={
										data.type
											? data.type.charAt(0).toUpperCase() + data.type.slice(1)
											: null
									}
								/>
								<Detail
									label={t("gaming.detailsReleased")}
									value={
										data.releaseDate
											? `${data.releaseDate}${data.comingSoon ? ` · ${t("gaming.detailsComingSoon")}` : ""}`
											: null
									}
								/>
								<Detail
									label={t("gaming.detailsDevelopers")}
									value={joinOrNull(data.developers)}
								/>
								<Detail
									label={t("gaming.detailsPublishers")}
									value={joinOrNull(data.publishers)}
								/>
								<Detail
									label={t("gaming.detailsGenres")}
									value={joinOrNull(genres)}
								/>
								<Detail
									label={t("gaming.detailsCategories")}
									value={joinOrNull(data.categories)}
								/>
								<Detail
									label={t("gaming.detailsPlatforms")}
									value={
										platformList(data.platforms)
											.map((kind) => t(kind))
											.join(", ") || null
									}
								/>
								<Detail
									label={t("gaming.detailsPrice")}
									value={formatPrice(data, t)}
								/>
								<Detail
									label={t("gaming.detailsLanguages")}
									value={plainLanguages(data.supportedLanguages)}
								/>
								{data.metacritic ? (
									<Detail
										label={t("gaming.detailsMetacritic")}
										value={String(data.metacritic.score)}
									/>
								) : null}
								{data.recommendations !== null ? (
									<Detail
										label={t("gaming.detailsRecommendations")}
										value={data.recommendations.toLocaleString(i18n.language)}
									/>
								) : null}
							</dl>

							{data.website ? (
								<p className="font-body text-body-sm">
									<button
										type="button"
										onClick={() => setExternalUrl(data.website)}
										className="inline-flex items-center gap-1 font-label text-label-sm text-primary underline"
									>
										<Icon name="open_in_new" className="text-[16px]" />
										{t("gaming.detailsWebsite")}
									</button>
								</p>
							) : null}

							{data.screenshots.length > 0 ? (
								<div>
									<p className="mb-1 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
										{t("gaming.detailsScreenshots")}
									</p>
									<div className="grid grid-cols-2 gap-2 md:grid-cols-3">
										{data.screenshots.map((url, index) => (
											<ScreenshotImage
												key={url}
												url={url}
												gameName={data.name}
												onOpen={() =>
													setPreview({
														noteId: `screenshot:${data.appId}:${index}`,
														noteTitle: t("gaming.detailsScreenshots"),
														noteUrl: game.storeUrl,
														gameTitle: data.name,
														url,
													})
												}
											/>
										))}
									</div>
								</div>
							) : null}

							{data.detailedDescription ? (
								<details className="rounded border border-outline-variant p-2">
									<summary className="cursor-pointer font-label text-label-sm text-primary">
										{t("gaming.detailsAbout")}
									</summary>
									<p className="mt-2 whitespace-pre-line font-body text-body-sm text-on-surface-variant">
										{data.detailedDescription}
									</p>
								</details>
							) : null}

							<p className="font-mono text-[10px] text-on-tertiary-container">
								{t("gaming.detailsFetched", {
									when: new Date(data.fetchedAt).toLocaleString(i18n.language),
								})}{" "}
								· {t("gaming.detailsSource")}
							</p>
						</div>
					)}
				</div>
			</Reveal>

			<ExternalLinkDialog
				url={externalUrl}
				onClose={() => setExternalUrl(null)}
			/>
			<ImagePreviewModal
				target={preview}
				onClose={() => setPreview(null)}
				allowSave={false}
				title={t("gaming.detailsScreenshots")}
				openLabel={t("gaming.openStore")}
			/>
		</div>
	);
}

function Detail({ label, value }: { label: string; value: string | null }) {
	if (!value) return null;
	return (
		<div className="min-w-0">
			<dt className="font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
				{label}
			</dt>
			<dd className="font-body text-body-sm text-on-surface">{value}</dd>
		</div>
	);
}

function joinOrNull(values: string[] | undefined): string | null {
	return values && values.length > 0 ? values.join(", ") : null;
}

function platformList(platforms: {
	windows: boolean;
	mac: boolean;
	linux: boolean;
}): Array<
	"gaming.platformWindows" | "gaming.platformMac" | "gaming.platformLinux"
> {
	const out: Array<
		"gaming.platformWindows" | "gaming.platformMac" | "gaming.platformLinux"
	> = [];
	if (platforms.windows) out.push("gaming.platformWindows");
	if (platforms.mac) out.push("gaming.platformMac");
	if (platforms.linux) out.push("gaming.platformLinux");
	return out;
}

function formatPrice(
	data: {
		isFree: boolean;
		price: {
			currency: string;
			final: number;
			discountPercent: number;
			formatted: string;
		} | null;
	},
	t: TFunction,
): string | null {
	if (data.isFree) return t("gaming.detailsFree");
	if (!data.price) return null;
	const base = data.price.formatted || String(data.price.final / 100);
	return data.price.discountPercent > 0
		? `${base} (−${data.price.discountPercent}%)`
		: base;
}

/** Steam returns an HTML list of supported languages; show plain labels. */
function plainLanguages(value: string | null): string | null {
	if (!value) return null;
	const text = value
		.replace(/<[^>]*>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return text ? text.slice(0, 300) : null;
}

function ScreenshotImage({
	url,
	gameName,
	onOpen,
}: {
	url: string;
	gameName: string;
	onOpen: () => void;
}) {
	const { t } = useTranslation();
	const image = useGamingImage(url);
	if (image.state === "error") {
		return (
			<div className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded border border-outline-variant bg-surface-container-high p-2 text-center">
				<Icon
					name="broken_image"
					className="text-[18px] text-on-tertiary-container"
				/>
				<Button variant="ghost" size="sm" icon="refresh" onClick={image.reload}>
					{t("gaming.imageReload")}
				</Button>
			</div>
		);
	}
	const percent = imageProgressPercent(image.loaded, image.total);
	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={t("gaming.detailsScreenshotOpen", { game: gameName })}
			className="overflow-hidden rounded border border-outline-variant transition-opacity hover:opacity-90 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
		>
			{image.src ? (
				<img
					src={image.src}
					alt={t("gaming.detailsScreenshotAlt", { game: gameName })}
					decoding="async"
					className="h-24 w-full object-cover"
				/>
			) : (
				<span className="flex h-24 w-full flex-col items-center justify-center gap-1 p-2 text-center">
					<span className="font-mono text-[10px] text-on-surface-variant">
						{image.state === "idle"
							? t("gaming.imageLoading")
							: imageProgressLabel(image.loaded, image.total, t)}
					</span>
					{percent !== null ? (
						<span className="h-1 w-16 overflow-hidden rounded-full bg-surface-container-high">
							<span
								className="block h-full rounded-full bg-primary transition-[width]"
								style={{ width: `${percent}%` }}
							/>
						</span>
					) : null}
				</span>
			)}
		</button>
	);
}
