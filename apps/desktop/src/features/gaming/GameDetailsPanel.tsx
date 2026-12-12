import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Button } from "@/components/ui/Button";
import { ExternalLinkDialog } from "@/components/ui/ExternalLinkDialog.js";
import { Icon, type IconProps } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { Select } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { useTextDirection } from "@/i18n";
import { fetchSettings } from "@/features/history/history-api.js";
import {
	fetchGamingGameDetails,
	fetchGamingGamePrice,
} from "@/features/gaming/gaming-api.js";
import { GamingTip, GAMING_TIP_IDS } from "@/features/gaming/GamingTip.js";
import { VideoPlayer } from "@/features/gaming/VideoPlayer.js";
import { formatAgeRating } from "@/features/gaming/gaming-age-ratings.js";
import {
	ImagePreviewModal,
	type ImagePreviewTarget,
} from "@/features/gaming/ImagePreviewModal.js";
import { useGamingImage } from "@/features/gaming/use-gaming-image.js";
import {
	imageProgressLabel,
	imageProgressPercent,
} from "@/features/gaming/image-progress.js";
import {
	readResponseBytes,
	type ByteProgress,
} from "@/features/gaming/read-response-bytes.js";
import {
	downloadBlob,
	extFromUrl,
	slugify,
} from "@/features/media/attribution.js";
import {
	DEFAULT_PRICE_REGIONS,
	PRICE_REGION_OPTIONS,
	localRegion,
	regionName,
} from "@/features/gaming/gaming-price-regions.js";
import type {
	GamingDescriptionBlock,
	GamingGame,
	GamingGameDetails,
	GamingRegionalPrice,
} from "@vorynth/types";

/**
 * Game details (v1.8.5, expanded v1.8.6) — the public Steam Store
 * `appdetails` payload for the selected game: a hero, store facts, regional
 * prices, languages with full-audio markers, ratings, requirements, media,
 * editions, notices and the store descriptions. Fetched only when the reader
 * explicitly expands it; regional prices are separate cached requests.
 */
export function GameDetailsPanel({ game }: { game: GamingGame }) {
	const { t, i18n } = useTranslation();
	const [open, setOpen] = useState(false);
	const [externalUrl, setExternalUrl] = useState<string | null>(null);
	const [preview, setPreview] = useState<ImagePreviewTarget | null>(null);
	// About media is fetched/rendered only once the reader expands the text —
	// marketing descriptions can carry several large images and clips.
	const [aboutOpen, setAboutOpen] = useState(false);
	// The About <details> remounts collapsed when the panel reopens; forget the
	// previous open state so its media is never fetched while hidden.
	useEffect(() => {
		if (!open) setAboutOpen(false);
	}, [open]);
	const [movie, setMovie] = useState<
		GamingGameDetails["movies"][number] | null
	>(null);

	const details = useQuery({
		queryKey: ["gaming-details", game.appId],
		queryFn: () => fetchGamingGameDetails(game.appId),
		enabled: open,
		staleTime: 10 * 60_000,
		retry: false,
	});
	const data = details.data ?? null;
	// The reader's price region comes from Settings → Gaming; until they pick
	// one, fall back to the system region.
	const settings = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
		staleTime: 30_000,
	});
	const storedRegion = settings.data?.["gaming.priceRegion"];
	const local = useMemo(() => {
		if (
			typeof storedRegion === "string" &&
			/^[A-Za-z]{2}$/.test(storedRegion)
		) {
			return storedRegion.toUpperCase();
		}
		return localRegion();
	}, [storedRegion]);

	const genres = useMemo(
		() => data?.genres ?? game.genres ?? [],
		[data?.genres, game.genres],
	);

	const languages = useMemo(
		() =>
			data?.languageSupport?.length
				? data.languageSupport
				: fallbackLanguages(data?.supportedLanguages ?? null),
		[data?.languageSupport, data?.supportedLanguages],
	);
	const requirements = useMemo(() => {
		const req = data?.requirements;
		const blocks = [
			{
				key: "windows",
				label: t("gaming.platformWindows"),
				value: req?.windows,
			},
			{ key: "mac", label: t("gaming.platformMac"), value: req?.mac },
			{ key: "linux", label: t("gaming.platformLinux"), value: req?.linux },
		];
		return blocks.filter(
			(block): block is { key: string; label: string; value: string } =>
				Boolean(block.value),
		);
	}, [data?.requirements, t]);

	const controller =
		data?.controllerSupport === "full"
			? t("gaming.detailsControllerFull")
			: data?.controllerSupport === "partial"
				? t("gaming.detailsControllerPartial")
				: null;
	const revision =
		data?.requiredAge && data.requiredAge > 0 ? `${data.requiredAge}+` : null;
	const dlcCount = data?.dlcIds?.length ?? 0;
	const hasReviews = Boolean(
		data?.metacritic ||
		data?.recommendations != null ||
		(data?.ratings?.length ?? 0) > 0 ||
		data?.contentDescriptorNotes,
	);
	const hasSupport = Boolean(
		data?.support?.url ||
		data?.support?.email ||
		data?.legalNotice ||
		data?.drmNotice ||
		data?.accountNotice,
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
						<div className="space-y-4">
							<Hero
								data={data}
								onOpenImage={() => {
									const url = heroImageUrl(data);
									if (!url) return;
									setPreview({
										noteId: `artwork:${data.appId}`,
										noteTitle: t("gaming.artworkPreview"),
										noteUrl: game.storeUrl,
										gameTitle: data.name,
										url,
									});
								}}
							/>

							{data.shortDescription ? (
								<p className="font-body text-body-md text-on-surface">
									{data.shortDescription}
								</p>
							) : null}

							<Section
								icon="info"
								title={t("gaming.detailsFacts")}
								help={t("gaming.detailsFactsHelp")}
							>
								<dl className="rounded border border-outline-variant">
									<Detail
										label={t("gaming.detailsType")}
										help={t("gaming.detailsTypeHelp")}
										value={
											data.type
												? data.type.charAt(0).toUpperCase() + data.type.slice(1)
												: null
										}
									/>
									<Detail
										label={t("gaming.detailsReleased")}
										help={t("gaming.detailsReleasedHelp")}
										value={
											data.releaseDate
												? `${data.releaseDate}${data.comingSoon ? ` · ${t("gaming.detailsComingSoon")}` : ""}`
												: null
										}
									/>
									<Detail
										label={t("gaming.detailsDevelopers")}
										help={t("gaming.detailsDevelopersHelp")}
										value={joinOrNull(data.developers)}
									/>
									<Detail
										label={t("gaming.detailsPublishers")}
										help={t("gaming.detailsPublishersHelp")}
										value={joinOrNull(data.publishers)}
									/>
									<Detail
										label={t("gaming.detailsGenres")}
										help={t("gaming.detailsGenresHelp")}
										value={joinOrNull(genres)}
									/>
									<Detail
										label={t("gaming.detailsCategories")}
										help={t("gaming.detailsCategoriesHelp")}
										value={joinOrNull(data.categories)}
									/>
									<Detail
										label={t("gaming.detailsPlatforms")}
										help={t("gaming.detailsPlatformsHelp")}
										value={
											platformList(data.platforms)
												.map((kind) => t(kind))
												.join(", ") || null
										}
									/>
									<Detail
										label={t("gaming.detailsController")}
										help={t("gaming.detailsControllerHelp")}
										value={controller}
									/>
									<Detail
										label={t("gaming.detailsAchievements")}
										help={t("gaming.detailsAchievementsHelp")}
										value={
											data.achievements != null
												? String(data.achievements)
												: null
										}
									/>
									<Detail
										label={t("gaming.detailsAgeRating")}
										help={t("gaming.detailsAgeRatingHelp")}
										value={revision}
									/>
								</dl>
								{dlcCount > 0 ? (
									<p className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant">
										{t("gaming.detailsDlcCount", { count: dlcCount })}
										<FieldHelp
											text={t("gaming.detailsDlcCountHelp")}
											field={t("gaming.detailsDlcCount", { count: dlcCount })}
										/>
									</p>
								) : null}
							</Section>

							<PriceSection data={data} local={local} />

							{hasReviews ? (
								<Section
									icon="reviews"
									title={t("gaming.detailsReviews")}
									help={t("gaming.detailsReviewsHelp")}
								>
									<dl className="rounded border border-outline-variant">
										{data.metacritic ? (
											<Detail
												label={t("gaming.detailsMetacritic")}
												help={t("gaming.detailsMetacriticHelp")}
												value={String(data.metacritic.score)}
											/>
										) : null}
										{data.recommendations != null ? (
											<Detail
												label={t("gaming.detailsRecommendations")}
												help={t("gaming.detailsRecommendationsHelp")}
												value={data.recommendations.toLocaleString(
													i18n.language,
												)}
											/>
										) : null}
									</dl>
									{data.ratings?.length ? (
										<div className="flex flex-wrap items-center gap-2">
											<span className="flex items-center gap-1 font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
												{t("gaming.detailsRatingsLabel")}
												<FieldHelp
													text={t("gaming.detailsRatingsHelp")}
													field={t("gaming.detailsRatingsLabel")}
												/>
											</span>
											{data.ratings.map((rating) => (
												<span
													key={`${rating.board}-${rating.rating}`}
													className="rounded bg-surface-container-high px-2 py-0.5 font-body text-body-sm text-on-surface"
												>
													{formatAgeRating(rating, i18n.language)}
												</span>
											))}
										</div>
									) : null}
									{data.contentDescriptorNotes ? (
										<p className="flex items-start gap-1.5 font-body text-body-sm text-on-surface-variant">
											<span className="min-w-0">
												{data.contentDescriptorNotes}
											</span>
											<span className="mt-0.5">
												<FieldHelp
													text={t("gaming.detailsContentNotesHelp")}
													field={t("gaming.detailsContentNotes")}
												/>
											</span>
										</p>
									) : null}
								</Section>
							) : null}

							{languages.length > 0 ? (
								<Section
									icon="translate"
									title={t("gaming.detailsLanguages")}
									help={t("gaming.detailsLanguagesHelp")}
								>
									{languages.some((language) => language.fullAudio) ? (
										<p className="flex items-center gap-1 font-body text-body-sm text-on-tertiary-container">
											<Icon name="volume_up" className="text-[14px]" />
											{t("gaming.detailsFullAudio")}
										</p>
									) : null}
									<div className="flex flex-wrap gap-1.5">
										{languages.map((language) => (
											<span
												key={language.name}
												className="inline-flex items-center gap-1 rounded bg-surface-container-high px-2 py-0.5 font-body text-body-sm text-on-surface"
											>
												{language.name}
												{language.fullAudio ? (
													<>
														<Icon
															name="volume_up"
															className="text-[12px] text-secondary"
														/>
														<span className="sr-only">
															{t("gaming.detailsFullAudio")}
														</span>
													</>
												) : null}
											</span>
										))}
									</div>
								</Section>
							) : null}

							{requirements.length > 0 ? (
								<Section
									icon="memory"
									title={t("gaming.detailsRequirements")}
									help={t("gaming.detailsRequirementsHelp")}
								>
									<div className="space-y-2">
										{requirements.map((block) => (
											<details
												key={block.key}
												className="rounded border border-outline-variant p-2"
											>
												<summary className="cursor-pointer font-label text-label-sm text-primary">
													{block.label}
												</summary>
												<p className="mt-2 whitespace-pre-line font-body text-body-sm text-on-surface-variant">
													{block.value}
												</p>
											</details>
										))}
									</div>
								</Section>
							) : null}

							{data.screenshots.length > 0 ? (
								<Section
									icon="photo_library"
									title={t("gaming.detailsScreenshots")}
									help={t("gaming.detailsScreenshotsHelp")}
								>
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
								</Section>
							) : null}

							{data.movies.length > 0 ? (
								<Section
									icon="smart_display"
									title={t("gaming.detailsVideos")}
									help={t("gaming.detailsVideosHelp")}
								>
									<div className="grid grid-cols-2 gap-2 md:grid-cols-3">
										{data.movies.map((entry, index) => (
											<MovieCard
												key={`${entry.name}-${index}`}
												movie={entry}
												onOpen={() => setMovie(entry)}
											/>
										))}
									</div>
								</Section>
							) : null}

							{data.editions?.length ? (
								<Section
									icon="storefront"
									title={t("gaming.detailsEditions")}
									help={t("gaming.detailsEditionsHelp")}
								>
									<ul className="space-y-1">
										{data.editions.map((edition) => (
											<li
												key={edition}
												className="font-body text-body-sm text-on-surface-variant"
											>
												{edition}
											</li>
										))}
									</ul>
								</Section>
							) : null}

							{data.aboutTheGame ||
							data.detailedDescription ||
							(data.descriptionBlocks?.length ?? 0) > 0 ? (
								<details
									className="rounded border border-outline-variant p-2"
									onToggle={(event) => setAboutOpen(event.currentTarget.open)}
								>
									<summary className="flex cursor-pointer items-center gap-1.5 font-label text-label-sm text-primary">
										{t("gaming.detailsAbout")}
										<FieldHelp
											text={t("gaming.detailsAboutHelp")}
											field={t("gaming.detailsAbout")}
										/>
									</summary>
									{aboutOpen ? (
										<div className="mt-2 space-y-3">
											{data.descriptionBlocks?.length ? (
												<>
													{data.descriptionBlocks.map((block, index) => {
														if (block.type === "text") {
															return (
																<p
																	key={`text-${index}`}
																	className="whitespace-pre-line font-body text-body-md text-on-surface"
																>
																	{block.text}
																</p>
															);
														}
														if (block.type === "image") {
															return (
																<AboutImage
																	key={`image-${index}`}
																	url={block.url}
																	gameName={data.name}
																	onOpen={() =>
																		setPreview({
																			noteId: `about:${data.appId}:${index}`,
																			noteTitle: t("gaming.detailsAbout"),
																			noteUrl: game.storeUrl,
																			gameTitle: data.name,
																			url: block.url,
																		})
																	}
																/>
															);
														}
														return (
															<AboutVideo
																key={`video-${index}`}
																block={block}
																gameName={data.name}
																onOpen={() =>
																	setMovie({
																		name: t("gaming.detailsAboutVideo"),
																		thumbnail: block.poster,
																		mp4: block.mp4,
																		webm: block.webm,
																	})
																}
															/>
														);
													})}
													{data.detailedDescription &&
													data.detailedDescription !== data.aboutTheGame ? (
														<p className="whitespace-pre-line font-body text-body-sm text-on-surface-variant">
															{data.detailedDescription}
														</p>
													) : null}
												</>
											) : (
												<>
													{data.aboutTheGame ? (
														<p className="whitespace-pre-line font-body text-body-md text-on-surface">
															{data.aboutTheGame}
														</p>
													) : null}
													{data.detailedDescription &&
													data.detailedDescription !== data.aboutTheGame ? (
														<p className="whitespace-pre-line font-body text-body-sm text-on-surface-variant">
															{data.detailedDescription}
														</p>
													) : null}
												</>
											)}
										</div>
									) : null}
								</details>
							) : null}

							{hasSupport ? (
								<Section
									icon="support_agent"
									title={t("gaming.detailsSupport")}
									help={t("gaming.detailsSupportHelp")}
								>
									<div className="flex flex-wrap items-center gap-3">
										{data.support?.url ? (
											<button
												type="button"
												onClick={() =>
													setExternalUrl(data.support?.url ?? null)
												}
												className="inline-flex items-center gap-1 font-label text-label-sm text-primary underline"
											>
												<Icon name="open_in_new" className="text-[16px]" />
												{t("gaming.detailsSupport")}
											</button>
										) : null}
										{data.support?.email ? (
											<a
												href={`mailto:${data.support.email}`}
												className="font-label text-label-sm text-primary underline"
											>
												{data.support.email}
											</a>
										) : null}
									</div>
									{data.legalNotice || data.drmNotice || data.accountNotice ? (
										<details className="rounded border border-outline-variant p-2">
											<summary className="cursor-pointer font-label text-label-sm text-primary">
												{t("gaming.detailsNotices")}
											</summary>
											<div className="mt-2 space-y-2">
												{data.legalNotice ? (
													<Notice
														label={t("gaming.detailsLegalNotice")}
														text={data.legalNotice}
													/>
												) : null}
												{data.drmNotice ? (
													<Notice
														label={t("gaming.detailsDrmNotice")}
														text={data.drmNotice}
													/>
												) : null}
												{data.accountNotice ? (
													<Notice
														label={t("gaming.detailsAccountNotice")}
														text={data.accountNotice}
													/>
												) : null}
											</div>
										</details>
									) : null}
								</Section>
							) : null}

							<div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-2">
								<p className="font-mono text-[10px] text-on-tertiary-container">
									{t("gaming.detailsFetched", {
										when: new Date(data.fetchedAt).toLocaleString(
											i18n.language,
										),
									})}{" "}
									· {t("gaming.detailsSource")}
								</p>
								<div className="flex flex-wrap items-center gap-3">
									{data.website ? (
										<button
											type="button"
											onClick={() => setExternalUrl(data.website)}
											className="inline-flex items-center gap-1 font-label text-label-sm text-primary underline"
										>
											<Icon name="open_in_new" className="text-[16px]" />
											{t("gaming.detailsWebsite")}
										</button>
									) : null}
									<button
										type="button"
										onClick={() => setExternalUrl(game.storeUrl)}
										className="inline-flex items-center gap-1 font-label text-label-sm text-primary underline"
									>
										<Icon name="storefront" className="text-[16px]" />
										{t("gaming.openStore")}
									</button>
								</div>
							</div>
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
				title={
					preview?.noteId.startsWith("artwork:")
						? t("gaming.artworkPreview")
						: preview?.noteId.startsWith("about:")
							? t("gaming.detailsAbout")
							: t("gaming.detailsScreenshots")
				}
				openLabel={t("gaming.openStore")}
			/>
			<VideoModal
				movie={movie}
				gameTitle={game.title}
				onClose={() => setMovie(null)}
				onOpenStore={() => {
					setMovie(null);
					setExternalUrl(game.storeUrl);
				}}
			/>
		</div>
	);
}

/** Compact, icon-labelled section used by the expanded details. */
function Section({
	icon,
	title,
	help,
	children,
}: {
	icon: IconProps["name"];
	title: string;
	/** Optional one-line explanation shown from a small help icon. */
	help?: string;
	children: ReactNode;
}) {
	return (
		<section className="space-y-2">
			<h4 className="flex items-center gap-2 border-b border-outline-variant pb-1.5 font-label text-label-sm uppercase tracking-widest text-on-surface-variant">
				<Icon name={icon} className="text-base" />
				{title}
				{help ? <FieldHelp text={help} field={title} /> : null}
			</h4>
			{children}
		</section>
	);
}

/**
 * Tiny `?` affordance next to a Details field. Hover/focus opens the themed
 * tooltip that says what the field means. Clicks never toggle a parent
 * `<summary>` or trigger another control.
 */
function FieldHelp({ text, field }: { text: string; field: string }) {
	const { t } = useTranslation();
	const textDir = useTextDirection();
	return (
		<Tooltip label={text} wrap dir={textDir(text)}>
			<button
				type="button"
				aria-label={t("gaming.detailsHelpAbout", { field })}
				onClick={(event) => event.stopPropagation()}
				className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full normal-case tracking-normal text-on-tertiary-container transition-colors hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
			>
				<Icon name="help" className="text-[13px]" />
			</button>
		</Tooltip>
	);
}

/**
 * Wide store artwork fitted inside the panel (never cropped), with the name
 * and type separated from the image by a border.
 */
/** The one artwork the hero shows — also the URL its preview opens. */
function heroImageUrl(data: GamingGameDetails): string | null {
	return data.backgroundImage ?? data.headerImage ?? data.capsuleImage ?? null;
}

function Hero({
	data,
	onOpenImage,
}: {
	data: GamingGameDetails;
	onOpenImage?: () => void;
}) {
	const { t } = useTranslation();
	const image = useGamingImage(heroImageUrl(data));
	const src = image.state === "ready" ? image.src : null;
	return (
		<div className="overflow-hidden rounded-lg border border-outline-variant">
			<div className="flex h-40 items-center justify-center bg-surface-container-high sm:h-48">
				{src ? (
					<button
						type="button"
						onClick={onOpenImage}
						aria-label={t("gaming.imageOpenAria", { game: data.name })}
						className="group relative flex h-full w-full items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
					>
						<img
							src={src}
							alt=""
							decoding="async"
							className="max-h-full max-w-full object-contain"
						/>
						<span
							aria-hidden
							className="pointer-events-none absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
						>
							<Icon name="zoom_in" className="text-[20px]" />
						</span>
					</button>
				) : (
					<div className="h-full w-full bg-gradient-to-br from-primary-container/40 via-surface-container-high to-surface-container-low" />
				)}
			</div>
			<div className="border-t border-outline-variant bg-surface-container-low px-3 py-2">
				<h3 className="font-headline text-headline-sm text-on-surface">
					{data.name}
				</h3>
				<div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-on-tertiary-container">
					{data.type ? (
						<span className="rounded bg-surface-container-high px-1.5 py-0.5 uppercase tracking-wider">
							{data.type}
						</span>
					) : null}
					{data.releaseDate ? <span>{data.releaseDate}</span> : null}
				</div>
			</div>
		</div>
	);
}

/** Base price plus the per-region table. */
function PriceSection({
	data,
	local,
}: {
	data: GamingGameDetails;
	local: string | null;
}) {
	const { t, i18n } = useTranslation();
	const textDir = useTextDirection();
	const region = regionName(local ?? "US", i18n.language);
	const tooltip = t("gaming.detailsPriceTooltip", { region });
	return (
		<Section icon="payments" title={t("gaming.detailsPrice")}>
			<div className="rounded border border-outline-variant bg-surface-container-low p-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="flex items-center gap-2 font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
						<span className="font-mono text-[11px]">US</span>
						{local === "US" ? (
							<LocalBadge label={t("gaming.detailsPriceLocal")} />
						) : null}
						<Tooltip label={tooltip} wrap dir={textDir(tooltip)}>
							<button
								type="button"
								aria-label={t("gaming.detailsPriceTooltipLabel")}
								className="inline-flex h-4 w-4 items-center justify-center rounded-full text-on-tertiary-container transition-colors hover:text-primary focus:outline-2 focus:outline-offset-2 focus:outline-primary"
							>
								<Icon name="info" className="text-[14px]" />
							</button>
						</Tooltip>
					</p>
				</div>
				<p className="mt-1 border-t border-outline-variant pt-1 font-mono text-mono-technical text-primary dir-ltr-isolate">
					{formatPrice(data, t) ?? t("gaming.detailsPriceFailed")}
				</p>
			</div>
			{data.isFree ? null : <RegionalPrices appId={data.appId} local={local} />}
		</Section>
	);
}

function LocalBadge({ label }: { label: string }) {
	return (
		<span className="rounded bg-primary-container px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-primary-container">
			{label}
		</span>
	);
}

/**
 * The region table. The US base price comes from the details call; the other
 * regions are separate cached requests, fetched in parallel but serialized by
 * the engine's Steam request spacing. Each row resolves as its price arrives.
 */
function RegionalPrices({
	appId,
	local,
}: {
	appId: string;
	local: string | null;
}) {
	const { t, i18n } = useTranslation();
	const [extraRegions, setExtraRegions] = useState<string[]>([]);

	const regions = useMemo(() => {
		const defaults = DEFAULT_PRICE_REGIONS.filter((region) => region !== "US");
		const localCode =
			local && local !== "US" && !defaults.includes(local) ? local : null;
		return [
			...(localCode ? [localCode] : []),
			...defaults,
			...extraRegions,
		].filter((region, index, all) => all.indexOf(region) === index);
	}, [extraRegions, local]);

	const queries = useQueries({
		queries: regions.map((region) => ({
			queryKey: ["gaming-price", appId, region],
			queryFn: () => fetchGamingGamePrice(appId, region),
			staleTime: 10 * 60_000,
			retry: false,
		})),
	});

	const options = PRICE_REGION_OPTIONS.filter(
		(region) => region !== "US" && !regions.includes(region),
	).map((region) => ({
		value: region,
		label: `${regionName(region, i18n.language)} · ${region}`,
	}));

	return (
		<div className="mt-3 space-y-2">
			<p className="flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
				{t("gaming.detailsPriceRegionTitle")}
				<FieldHelp
					text={t("gaming.detailsPriceRegionsHelp")}
					field={t("gaming.detailsPriceRegionTitle")}
				/>
			</p>
			<p className="font-body text-body-sm text-on-tertiary-container">
				{t("gaming.detailsPriceRegionHint")}
			</p>
			<div className="grid gap-2 sm:grid-cols-2">
				{regions.map((region, index) => (
					<PriceRow
						key={region}
						region={region}
						data={queries[index]?.data ?? null}
						loading={queries[index]?.isLoading ?? false}
						error={queries[index]?.isError ?? false}
						isLocal={region === local}
					/>
				))}
			</div>
			{options.length > 0 ? (
				<Select
					value=""
					onChange={(region) => {
						if (region && !regions.includes(region)) {
							setExtraRegions((current) => [...current, region]);
						}
					}}
					aria-label={t("gaming.detailsPriceAddRegion")}
					placeholder={t("gaming.detailsPriceAddRegion")}
					searchable
					searchPlaceholder={t("gaming.detailsPriceSearchRegion")}
					noResultsLabel={t("gaming.detailsPriceNoRegion")}
					options={options}
				/>
			) : null}
		</div>
	);
}

function PriceRow({
	region,
	data,
	loading,
	error,
	isLocal,
}: {
	region: string;
	data: GamingRegionalPrice | null;
	loading: boolean;
	error: boolean;
	isLocal: boolean;
}) {
	const { t, i18n } = useTranslation();
	const name = regionName(region, i18n.language);
	const price = data;
	return (
		<div className="rounded border border-outline-variant bg-surface-container-low p-2.5">
			<div className="flex items-center justify-between gap-2">
				<p className="min-w-0 font-label text-label-sm text-on-surface">
					<span className="truncate">{name}</span>{" "}
					<span className="font-mono text-[10px] text-on-tertiary-container">
						{region}
						{price?.currency ? ` · ${price.currency}` : ""}
					</span>
				</p>
				{isLocal ? <LocalBadge label={t("gaming.detailsPriceLocal")} /> : null}
			</div>
			<p className="mt-1 flex flex-wrap items-baseline gap-1.5 border-t border-outline-variant/60 pt-1 font-mono text-body-md text-on-surface">
				{loading ? (
					<span className="animate-pulse text-on-tertiary-container">…</span>
				) : error || !price ? (
					<span className="font-body text-body-sm text-on-tertiary-container">
						{t("gaming.detailsPriceFailed")}
					</span>
				) : price.isFree ? (
					<span className="text-secondary">{t("gaming.detailsFree")}</span>
				) : price.available && price.formatted ? (
					<>
						{price.discountPercent > 0 && price.initialFormatted ? (
							<span className="text-on-tertiary-container line-through">
								{price.initialFormatted}
							</span>
						) : null}
						<span className="text-primary">{price.formatted}</span>
						{price.discountPercent > 0 ? (
							<span className="text-secondary">
								{`(−${price.discountPercent}%)`}
							</span>
						) : null}
					</>
				) : (
					<span className="font-body text-body-sm text-on-tertiary-container">
						{t("gaming.detailsPriceUnavailable")}
					</span>
				)}
			</p>
		</div>
	);
}

function MovieCard({
	movie,
	onOpen,
}: {
	movie: GamingGameDetails["movies"][number];
	onOpen: () => void;
}) {
	const { t } = useTranslation();
	const image = useGamingImage(movie.thumbnail);
	const hasVideo = Boolean(movie.mp4 || movie.webm || movie.hls || movie.dash);
	const inner = (
		<>
			{image.src ? (
				<img
					src={image.src}
					alt=""
					decoding="async"
					className="aspect-video w-full object-cover"
				/>
			) : (
				<span className="flex aspect-video w-full items-center justify-center bg-surface-container-high">
					<Icon
						name="movie"
						className="text-[24px] text-on-tertiary-container"
					/>
				</span>
			)}
			<span className="absolute inset-0 flex items-center justify-center bg-black/35">
				<Icon
					name={hasVideo ? "play_circle" : "movie"}
					className="text-[36px] text-white"
				/>
			</span>
			<span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 to-transparent p-2 font-label text-[11px] text-white">
				{movie.name}
			</span>
		</>
	);
	if (!hasVideo) {
		return (
			<div className="relative overflow-hidden rounded border border-outline-variant">
				{inner}
			</div>
		);
	}
	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={`${t("gaming.detailsPlayVideo")}: ${movie.name}`}
			className="relative overflow-hidden rounded border border-outline-variant transition-opacity hover:opacity-90 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
		>
			{inner}
		</button>
	);
}

/**
 * Trailer preview (v1.8.6). Modern Steam trailers are HLS (`hls_264_master`)
 * or DASH; WebKit plays HLS natively. Direct MP4/WebM is downloadable; the
 * adaptive-only case links to the store page instead of pretending to save a
 * playlist as a video.
 */
function VideoModal({
	movie,
	gameTitle,
	onClose,
	onOpenStore,
}: {
	movie: GamingGameDetails["movies"][number] | null;
	gameTitle: string;
	onClose: () => void;
	onOpenStore: () => void;
}) {
	const { t } = useTranslation();
	const [downloading, setDownloading] = useState(false);
	const [downloadFailed, setDownloadFailed] = useState(false);
	const [playFailed, setPlayFailed] = useState(false);
	const [progress, setProgress] = useState<ByteProgress | null>(null);

	useBodyScrollLock(Boolean(movie));
	useEffect(() => {
		if (!movie) return;
		const onKey = (event: KeyboardEvent) => {
			// Escape leaves fullscreen first; only close the modal when the
			// player is not fullscreen.
			if (event.key === "Escape" && !document.fullscreenElement) onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [movie, onClose]);
	useEffect(() => {
		setPlayFailed(false);
		setDownloadFailed(false);
		setProgress(null);
	}, [movie]);

	if (!movie) return null;
	const src = movie.mp4 ?? movie.webm ?? movie.hls ?? movie.dash;
	if (!src) return null;
	const directUrl = movie.mp4 ?? movie.webm ?? null;
	const percent = imageProgressPercent(
		progress?.loaded ?? 0,
		progress?.total ?? null,
	);
	const download = async () => {
		if (!directUrl || downloading) return;
		setDownloading(true);
		setDownloadFailed(false);
		setProgress({ loaded: 0, total: null });
		try {
			const res = await fetch(directUrl);
			if (!res.ok) throw new Error("download failed");
			const blob = await readResponseBytes(res, setProgress);
			const ext = extFromUrl(directUrl, blob.type || null);
			downloadBlob(blob, `${slugify(gameTitle)}-${slugify(movie.name)}.${ext}`);
		} catch {
			setDownloadFailed(true);
		} finally {
			setDownloading(false);
			setProgress(null);
		}
	};
	return (
		<div
			className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[1px] animate-fade-in"
			role="dialog"
			aria-modal="true"
			aria-label={movie.name}
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
		>
			<div className="w-full max-w-4xl overflow-hidden rounded-lg border border-outline-variant bg-surface-container shadow-2xl animate-scale-in">
				<div className="flex items-center justify-between gap-2 border-b border-outline-variant px-4 py-2">
					<p className="truncate font-label text-label-md text-on-surface">
						{movie.name}
					</p>
					<button
						type="button"
						onClick={onClose}
						aria-label={t("gaming.imageClose")}
						className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-outline-variant text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
					>
						<Icon name="close" className="text-[18px]" />
					</button>
				</div>
				{playFailed ? (
					<div className="flex flex-col items-center gap-2 bg-black p-8 text-center">
						<Icon name="videocam_off" className="text-[28px] text-white/70" />
						<p className="font-body text-body-sm text-white/80">
							{t("gaming.detailsVideoUnavailable")}
						</p>
						<Button
							variant="secondary"
							size="sm"
							icon="open_in_new"
							onClick={onOpenStore}
						>
							{t("gaming.openStore")}
						</Button>
					</div>
				) : (
					<VideoPlayer
						src={src}
						poster={movie.thumbnail}
						title={movie.name}
						onPlaybackError={() => setPlayFailed(true)}
					/>
				)}
				<div className="space-y-2 border-t border-outline-variant px-4 py-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex flex-wrap items-center gap-2">
							{directUrl ? (
								<Button
									variant="secondary"
									size="sm"
									icon={downloading ? "hourglass_top" : "download"}
									onClick={download}
									disabled={downloading}
								>
									{downloading ? t("gaming.imageLoading") : t("media.download")}
								</Button>
							) : null}
							<Button
								variant="ghost"
								size="sm"
								icon="open_in_new"
								onClick={onOpenStore}
							>
								{t("gaming.openStore")}
							</Button>
						</div>
						<Button variant="ghost" size="sm" onClick={onClose}>
							{t("gaming.imageCloseAction")}
						</Button>
					</div>
					{!directUrl ? (
						<p className="font-body text-body-sm text-on-surface-variant">
							{t("gaming.detailsVideoStreamOnly")}
						</p>
					) : null}
					{downloading && progress ? (
						<div>
							<p className="font-mono text-[11px] text-on-surface-variant">
								{imageProgressLabel(progress.loaded, progress.total, t)}
							</p>
							{percent !== null ? (
								<span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-surface-container-high">
									<span
										className="block h-full rounded-full bg-primary transition-[width]"
										style={{ width: `${percent}%` }}
									/>
								</span>
							) : null}
						</div>
					) : null}
					{downloadFailed ? (
						<p className="font-body text-body-sm text-error">
							{t("media.downloadFailed")}
						</p>
					) : null}
				</div>
			</div>
		</div>
	);
}

function Notice({ label, text }: { label: string; text: string }) {
	return (
		<div>
			<p className="font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
				{label}
			</p>
			<p className="whitespace-pre-line font-body text-body-sm text-on-surface-variant">
				{text}
			</p>
		</div>
	);
}

/** One labelled fact as a divided row: label | value. */
function Detail({
	label,
	value,
	help,
}: {
	label: string;
	value: string | null;
	/** Optional explanation shown from a small help icon after the label. */
	help?: string;
}) {
	if (!value) return null;
	return (
		<div className="grid grid-cols-1 gap-1 border-b border-outline-variant px-3 py-2 last:border-b-0 sm:grid-cols-[10rem_1fr] sm:items-baseline sm:gap-4">
			<dt className="flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
				<span>{label}</span>
				{help ? <FieldHelp text={help} field={label} /> : null}
			</dt>
			<dd className="min-w-0 font-body text-body-sm text-on-surface sm:border-s sm:border-outline-variant sm:ps-4">
				{value}
			</dd>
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

/** Fallback for older cached payloads that predate `languageSupport`. */
function fallbackLanguages(
	value: string | null,
): Array<{ name: string; fullAudio: boolean }> {
	if (!value) return [];
	return value
		.split(/<br\s*\/?>/i)[0]!
		.replace(/<[^>]*>/g, " ")
		.replace(/\*/g, "")
		.split(",")
		.map((part) => part.replace(/\s+/g, " ").trim())
		.filter(Boolean)
		.slice(0, 40)
		.map((name) => ({ name, fullAudio: false }));
}

/** One image/GIF embedded in Steam's About description, at its position. */
function AboutImage({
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
			<div className="flex flex-col items-center gap-1 rounded border border-outline-variant bg-surface-container-high p-3 text-center">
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
			aria-label={t("gaming.imageOpenAria", { game: gameName })}
			className="group relative block w-full overflow-hidden rounded border border-outline-variant bg-surface-container-high transition-opacity hover:opacity-95 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
		>
			{image.src ? (
				<img
					src={image.src}
					alt=""
					loading="lazy"
					decoding="async"
					className="mx-auto max-h-[30rem] w-full object-contain"
				/>
			) : (
				<span className="flex aspect-video w-full flex-col items-center justify-center gap-1 p-3 text-center">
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
			{image.src ? (
				<span
					aria-hidden
					className="pointer-events-none absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
				>
					<Icon name="zoom_in" className="text-[18px]" />
				</span>
			) : null}
		</button>
	);
}

/**
 * A silent looping clip embedded in the About description. It plays inline
 * like Steam shows it; clicking opens the normal trailer player (fullscreen +
 * Download for the direct mp4/webm).
 */
function AboutVideo({
	block,
	gameName,
	onOpen,
}: {
	block: Extract<GamingDescriptionBlock, { type: "video" }>;
	gameName: string;
	onOpen: () => void;
}) {
	const { t } = useTranslation();
	const [failed, setFailed] = useState(false);
	const src = block.mp4 ?? block.webm;
	if (!src) return null;
	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={`${t("gaming.detailsPlayVideo")}: ${gameName}`}
			className="group relative block w-full overflow-hidden rounded border border-outline-variant bg-black transition-opacity hover:opacity-95 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
		>
			{failed ? (
				block.poster ? (
					<img
						src={block.poster}
						alt=""
						loading="lazy"
						decoding="async"
						className="mx-auto max-h-[30rem] w-full object-contain"
					/>
				) : (
					<span className="flex aspect-video w-full items-center justify-center">
						<Icon name="videocam_off" className="text-[28px] text-white/70" />
					</span>
				)
			) : (
				<video
					src={src}
					poster={block.poster ?? undefined}
					autoPlay
					muted
					loop
					playsInline
					preload="metadata"
					onError={() => setFailed(true)}
					className="pointer-events-none w-full bg-black"
				/>
			)}
			<span
				aria-hidden
				className="pointer-events-none absolute end-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
			>
				<Icon name="open_in_full" className="text-[18px]" />
			</span>
		</button>
	);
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
			<div className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded border border-outline-variant bg-surface-container-high p-2 text-center">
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
					className="aspect-video w-full object-cover"
				/>
			) : (
				<span className="flex aspect-video w-full flex-col items-center justify-center gap-1 p-2 text-center">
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
