import {
	type ReactNode,
	type RefObject,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { ExternalLinkDialog } from "@/components/ui/ExternalLinkDialog.js";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { isSafeExternalUrl } from "@/lib/steam-url.js";
import { CitationFallback } from "@/features/gaming/CitationFallback.js";
import {
	type CitationTarget,
	type CitationTargetReady,
} from "@/features/gaming/citation-target.js";
import { GamingIntelligencePanel } from "@/features/gaming/GamingIntelligencePanel.js";
import { GameDetailsPanel } from "@/features/gaming/GameDetailsPanel.js";
import { GamingTip, GAMING_TIP_IDS } from "@/features/gaming/GamingTip.js";
import { openSteamNote } from "@/features/gaming/steam-launch.js";
import {
	ImagePreviewModal,
	type ImagePreviewTarget,
} from "@/features/gaming/ImagePreviewModal.js";
import { useGamingArtwork } from "@/features/gaming/use-gaming-artwork.js";
import type {
	GamingGame,
	GamingNote,
	GamingNoteImage,
	GamingNoteKind,
	GamingNotesResponse,
} from "@vorynth/types";

/**
 * Patch Notes (v1.8.4) — the page's primary, roomy reading panel. It shows the
 * selected game's official notes with provider-derived labels, the last
 * refresh time, type filters, and a link to each original Steam post. With no
 * game selected it invites the reader to choose one or search the store; with
 * a game but no notes it offers a working Refresh action.
 */

export type NoteFilter = "all" | GamingNoteKind;

const FILTERS: Array<{ id: NoteFilter; labelKey: string }> = [
	{ id: "all", labelKey: "gaming.filterAll" },
	{ id: "patch", labelKey: "gaming.kindPatch" },
	{ id: "announcement", labelKey: "gaming.kindAnnouncement" },
	{ id: "external", labelKey: "gaming.kindExternal" },
];

export function NotesPanel({
	game,
	notes,
	isLoading,
	isError,
	isRefreshing,
	filter,
	onFilter,
	onRefresh,
	onRetry,
	onFindGame,
	mode,
	citationTarget,
	focusRecordId,
	imageTarget,
	canLaunchSteam,
}: {
	game: GamingGame | null;
	notes: GamingNotesResponse | undefined;
	isLoading: boolean;
	isError: boolean;
	isRefreshing: boolean;
	filter: NoteFilter;
	onFilter: (filter: NoteFilter) => void;
	onRefresh: () => void;
	onRetry: () => void;
	onFindGame: () => void;
	mode: "public" | "local" | undefined;
	citationTarget?: CitationTarget | null;
	/** Stored history record to reopen in the AI panel (citation jump). */
	focusRecordId?: string | null;
	/** Saved-image jump: open this note's image and scroll to the note. */
	imageTarget?: { noteId: string; url: string; nonce: string } | null;
	/** True when a Steam client is available to read notes in-app. */
	canLaunchSteam?: boolean;
}) {
	const { t, i18n } = useTranslation();
	const readerArtwork = useGamingArtwork(game?.artworkUrl ?? null);
	const [preview, setPreview] = useState<ImagePreviewTarget | null>(null);
	const [externalUrl, setExternalUrl] = useState<string | null>(null);
	const visibleNotes = useMemo(
		() =>
			(notes?.notes ?? []).filter(
				(note) => filter === "all" || note.kind === filter,
			),
		[notes, filter],
	);
	const imageNote = useMemo(
		() =>
			(notes?.notes ?? []).find((note) => note.id === imageTarget?.noteId) ??
			null,
		[notes, imageTarget?.noteId],
	);

	// A saved-image jump opens the preview and brings the source note into view,
	// including on repeated clicks (nonce), respecting reduced motion.
	useEffect(() => {
		if (!imageTarget || !imageNote || !game) return;
		setPreview({
			noteId: imageNote.id,
			noteTitle: imageNote.title,
			noteUrl: imageNote.url,
			gameTitle: game.title,
			url: imageTarget.url,
		});
		const element = document.getElementById(`gaming-note-${imageNote.id}`);
		if (!element) return;
		const reduce =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		element.scrollIntoView({
			behavior: reduce ? "auto" : "smooth",
			block: "center",
		});
	}, [
		imageTarget?.noteId,
		imageTarget?.url,
		imageTarget?.nonce,
		imageNote,
		game,
	]);
	const refreshLabel =
		mode === "local" ? t("gaming.localFetchNotes") : t("gaming.refresh");

	const openOriginalNote = (url: string) => {
		// Every note link opens the guard first; for Steam pages it offers the
		// recommended "Open in Steam" action next to "Open in browser".
		setExternalUrl(url);
	};

	if (!game) {
		return (
			<section
				id="gaming-notes"
				aria-labelledby="gaming-notes-title"
				className="flex min-h-[24rem] flex-col items-center justify-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-6 text-center"
			>
				<Icon
					name="campaign"
					className="text-[40px] text-on-tertiary-container"
				/>
				<h3
					id="gaming-notes-title"
					className="font-headline text-headline-md text-primary"
				>
					{t("gaming.notesPlaceholderTitle")}
				</h3>
				<p className="max-w-md font-body text-body-md text-on-surface-variant">
					{t("gaming.notesPlaceholderBody")}
				</p>
				<Button
					variant="secondary"
					size="sm"
					icon="search"
					onClick={onFindGame}
				>
					{t("gaming.searchLabel")}
				</Button>
			</section>
		);
	}

	return (
		<section
			id="gaming-notes"
			aria-labelledby="gaming-notes-title"
			className="min-h-[26rem] rounded-xl border border-outline-variant bg-surface-container-low p-5 md:p-6"
		>
			<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-3">
					{readerArtwork ? (
						<button
							type="button"
							onClick={() => {
								if (!game.artworkUrl) return;
								setPreview({
									noteId: `artwork:${game.appId}`,
									noteTitle: t("gaming.artworkPreview"),
									noteUrl: game.storeUrl,
									gameTitle: game.title,
									url: game.artworkUrl,
								});
							}}
							aria-label={t("gaming.imageOpenAria", { game: game.title })}
							className="group relative block h-12 w-24 shrink-0 overflow-hidden rounded-lg border border-outline-variant bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
						>
							<img
								src={readerArtwork}
								alt={t("gaming.artworkAlt", { game: game.title })}
								className="h-full w-full object-contain"
								loading="lazy"
							/>
							<span
								aria-hidden
								className="pointer-events-none absolute end-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
							>
								<Icon name="zoom_in" className="text-[14px]" />
							</span>
						</button>
					) : null}
					<div className="min-w-0">
						<h3
							id="gaming-notes-title"
							className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant"
						>
							<Icon name="campaign" className="text-base" />
							{t("gaming.notesFor", { game: game.title })}
						</h3>
						<p className="mt-1 font-mono text-[11px] text-on-tertiary-container">
							{notes?.lastRefreshedAt
								? t("gaming.updated", {
										when: formatDate(notes.lastRefreshedAt, i18n.language),
									})
								: t("gaming.neverUpdated")}
						</p>
					</div>
				</div>
				<Button
					variant="ghost"
					size="sm"
					icon="refresh"
					onClick={onRefresh}
					disabled={isRefreshing}
				>
					{isRefreshing ? t("gaming.refreshing") : refreshLabel}
				</Button>
			</div>

			<GameDetailsPanel key={game.appId} game={game} />

			<GamingTip
				id={GAMING_TIP_IDS.intelligenceJob}
				title={t("gaming.aiJobTipTitle")}
				icon="auto_awesome"
				className="mt-4"
			>
				{t("gaming.aiJobTipBody")}
			</GamingTip>

			<GamingIntelligencePanel
				appId={game.appId}
				provider={game.provider}
				notes={notes?.notes ?? []}
				scope={filter}
				focusRecordId={focusRecordId}
				onRefresh={onRefresh}
				refreshing={isRefreshing}
			/>

			{citationTarget?.status === "fallback" ? (
				<CitationFallback target={citationTarget} />
			) : null}
			{citationTarget?.status === "loading" ? (
				<p
					role="status"
					className="mt-4 font-mono text-[11px] uppercase tracking-widest text-on-tertiary-container"
				>
					{t("gaming.aiCitationLoading")}
				</p>
			) : null}

			<div
				className="mb-4 mt-6 flex flex-wrap gap-2"
				role="group"
				aria-label={t("gaming.notesFilterAria")}
			>
				{FILTERS.map((option) => (
					<button
						key={option.id}
						type="button"
						onClick={() => onFilter(option.id)}
						aria-pressed={filter === option.id}
						className={
							filter === option.id
								? "rounded-full border border-primary bg-primary-container px-3 py-1 font-label text-label-sm text-on-primary-container"
								: "rounded-full border border-outline-variant px-3 py-1 font-label text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-high"
						}
					>
						{t(option.labelKey)}
					</button>
				))}
			</div>

			{isError ? (
				<GhostCard className="flex flex-col items-start gap-3">
					<p className="font-body text-body-md text-error">
						{t("gaming.notesError")}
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
			) : isLoading ? (
				<p className="font-body text-body-md text-on-surface-variant">
					{t("gaming.loading")}
				</p>
			) : (
				<>
					{notes?.error ? (
						<div
							role="status"
							className="mb-3 rounded border border-outline-variant bg-surface-container-high px-4 py-3"
						>
							<p className="flex items-center gap-2 font-label text-label-md text-on-surface">
								<Icon name="cloud_off" className="text-base" />
								{t("gaming.offlineTitle")}
							</p>
							<p className="mt-1 font-body text-body-sm text-on-surface-variant">
								{t("gaming.offlineBody")}
							</p>
						</div>
					) : null}

					{visibleNotes.length === 0 ? (
						<GhostCard className="flex flex-col items-start gap-2">
							<p className="font-label text-label-md text-on-surface">
								{t("gaming.noNotes")}
							</p>
							<p className="font-body text-body-md text-on-surface-variant">
								{t("gaming.noNotesBody")}
							</p>
							<Button
								variant="secondary"
								size="sm"
								icon="refresh"
								onClick={onRefresh}
								disabled={isRefreshing}
							>
								{isRefreshing ? t("gaming.refreshing") : refreshLabel}
							</Button>
						</GhostCard>
					) : (
						<div className="space-y-4">
							{visibleNotes.map((note) => (
								<NoteCard
									key={note.id}
									note={note}
									gameTitle={game.title}
									onOpenImage={setPreview}
									onExternal={setExternalUrl}
									onOpenOriginal={openOriginalNote}
									highlight={
										citationTarget?.status === "ready" &&
										citationTarget.noteId === note.id
											? citationTarget
											: null
									}
								/>
							))}
						</div>
					)}
				</>
			)}

			<ImagePreviewModal
				target={preview}
				onClose={() => setPreview(null)}
				steamAvailable={canLaunchSteam}
				title={
					preview?.noteId.startsWith("artwork:")
						? t("gaming.artworkPreview")
						: undefined
				}
				// Game artwork is store media, not a patch-note image — preview and
				// Download only, never "Save to Vorynth".
				allowSave={preview ? !preview.noteId.startsWith("artwork:") : true}
			/>
			<ExternalLinkDialog
				url={externalUrl}
				onClose={() => setExternalUrl(null)}
				steamAvailable={canLaunchSteam}
				onOpenInSteam={openSteamNote}
			/>
		</section>
	);
}

function NoteCard({
	note,
	highlight,
	gameTitle,
	onOpenImage,
	onExternal,
	onOpenOriginal,
}: {
	note: GamingNote;
	highlight?: CitationTargetReady | null;
	gameTitle: string;
	onOpenImage: (target: ImagePreviewTarget) => void;
	onExternal: (url: string) => void;
	onOpenOriginal: (url: string) => void;
}) {
	const { t, i18n } = useTranslation();
	const markRef = useRef<HTMLElement>(null);

	useEffect(() => {
		if (!highlight) return;
		const element = markRef.current;
		if (!element) return;
		const reduce =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		element.scrollIntoView({
			behavior: reduce ? "auto" : "smooth",
			block: "center",
		});
		element.focus({ preventScroll: true });
	}, [highlight?.nonce, highlight?.start, highlight?.end]);

	const kindKey =
		note.kind === "patch"
			? "gaming.kindPatch"
			: note.kind === "announcement"
				? "gaming.kindAnnouncement"
				: "gaming.kindExternal";
	const canHighlight =
		Boolean(highlight) &&
		highlight!.noteId === note.id &&
		highlight!.start >= 0 &&
		highlight!.end <= note.contentText.length &&
		highlight!.end > highlight!.start;
	return (
		<article
			id={`gaming-note-${note.id}`}
			className="scroll-mt-24 rounded-xl border border-outline-variant bg-surface-container-low p-5"
		>
			<div className="mb-2 flex flex-wrap items-center gap-2">
				<span
					className={
						note.kind === "patch"
							? "rounded-full bg-primary-container px-2 py-0.5 font-label text-[11px] uppercase tracking-wider text-on-primary-container"
							: note.kind === "announcement"
								? "rounded-full bg-secondary-container px-2 py-0.5 font-label text-[11px] uppercase tracking-wider text-on-secondary-container"
								: "rounded-full bg-surface-container-high px-2 py-0.5 font-label text-[11px] uppercase tracking-wider text-on-surface-variant"
					}
				>
					{t(kindKey)}
				</span>
				<time
					dateTime={new Date(note.publishedAt).toISOString()}
					className="font-mono text-[11px] text-on-tertiary-container"
				>
					{formatDate(note.publishedAt, i18n.language)}
				</time>
				<span className="font-mono text-[11px] text-on-tertiary-container">
					{t("gaming.sourceSteam")}
				</span>
			</div>
			<h4 className="mb-1 font-label text-label-md text-on-surface">
				<a
					href={note.url}
					onClick={(event) => {
						event.preventDefault();
						onExternal(note.url);
					}}
					className="hover:text-primary hover:underline"
				>
					{note.title}
				</a>
			</h4>
			<p className="mb-2 font-body text-body-sm text-on-surface-variant">
				{[note.sourceLabel, note.author].filter(Boolean).join(" · ")}
			</p>
			<NoteBody
				note={note}
				gameTitle={gameTitle}
				canHighlight={canHighlight}
				highlight={highlight}
				markRef={markRef}
				onOpenImage={onOpenImage}
				onExternal={onExternal}
			/>
			<a
				href={note.url}
				onClick={(event) => {
					event.preventDefault();
					onOpenOriginal(note.url);
				}}
				className="mt-2 inline-block font-label text-label-sm text-primary underline"
			>
				{t("gaming.openOriginal")}
			</a>
		</article>
	);
}

function NoteBody({
	note,
	gameTitle,
	canHighlight,
	highlight,
	markRef,
	onOpenImage,
	onExternal,
}: {
	note: GamingNote;
	gameTitle: string;
	canHighlight: boolean;
	highlight?: CitationTargetReady | null;
	markRef: RefObject<HTMLElement>;
	onOpenImage: (target: ImagePreviewTarget) => void;
	onExternal: (url: string) => void;
}) {
	const { t } = useTranslation();
	const text = note.contentText;
	// Old payloads/tests may still hand us bare URL strings; normalize and
	// re-verify the host here too (defense in depth, R-A06).
	const images = (note.images as unknown as Array<GamingNoteImage | string>)
		.map((image) =>
			typeof image === "string"
				? ({ url: image, offset: null } as GamingNoteImage)
				: image,
		)
		.filter((image) => isSafeSteamImage(image.url));
	// Only offsets that point inside the stored text are usable; a note cached
	// by an older build has `null` offsets and falls back to a grid.
	const positioned = images
		.filter(
			(image) =>
				image.offset !== null &&
				image.offset >= 0 &&
				image.offset <= text.length,
		)
		.sort((a, b) => (a.offset ?? 0) - (b.offset ?? 0));
	const positionedSet = new Set(positioned);
	const legacy = images.filter((image) => !positionedSet.has(image));

	/** Linkify bare URLs; a click always goes through the external-link guard. */
	const linkify = (value: string): ReactNode[] => {
		const nodes: ReactNode[] = [];
		const pattern = /https?:\/\/[^\s<>"'`]+/gi;
		let last = 0;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(value))) {
			const raw = match[0].replace(/[.,;:!?)\]}"']+$/, "");
			const start = match.index;
			if (!isSafeExternalUrl(raw)) continue;
			if (start > last) nodes.push(value.slice(last, start));
			nodes.push(
				<a
					key={`link-${start}`}
					href={raw}
					rel="noreferrer noopener"
					onClick={(event) => {
						event.preventDefault();
						onExternal(raw);
					}}
					className="break-all text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
				>
					{raw}
				</a>,
			);
			last = start + raw.length;
			pattern.lastIndex = last;
		}
		if (last < value.length) nodes.push(value.slice(last));
		return nodes;
	};

	const renderSlice = (from: number, to: number) => {
		if (to <= from) return null;
		if (!canHighlight || !highlight) return linkify(text.slice(from, to));
		const start = Math.max(from, highlight.start);
		const end = Math.min(to, highlight.end);
		if (start >= end) return linkify(text.slice(from, to));
		return (
			<>
				{from < start ? linkify(text.slice(from, start)) : null}
				<mark
					ref={
						highlight.start >= from && highlight.start < to
							? markRef
							: undefined
					}
					tabIndex={-1}
					title={t("gaming.aiHighlightedPassage")}
					className="scroll-mt-24 rounded bg-primary-container px-0.5 text-on-primary-container outline-2 outline-offset-2 outline-primary focus:outline-primary"
				>
					{text.slice(start, end)}
				</mark>
				{end < to ? linkify(text.slice(end, to)) : null}
			</>
		);
	};

	const openImage = (image: GamingNoteImage) =>
		onOpenImage({
			noteId: note.id,
			noteTitle: note.title,
			noteUrl: note.url,
			gameTitle,
			url: image.url,
		});

	const blocks: ReactNode[] = [];
	let cursor = 0;
	positioned.forEach((image, index) => {
		const offset = Math.max(cursor, image.offset ?? cursor);
		if (offset > cursor) {
			blocks.push(
				<p
					key={`text-${index}`}
					className="whitespace-pre-line font-body text-body-md leading-relaxed text-on-surface"
				>
					{renderSlice(cursor, offset)}
				</p>,
			);
		}
		blocks.push(
			<NoteImage
				key={`image-${index}`}
				image={image}
				noteTitle={note.title}
				onOpen={() => openImage(image)}
			/>,
		);
		cursor = offset;
	});
	if (cursor < text.length) {
		blocks.push(
			<p
				key="text-end"
				className="whitespace-pre-line font-body text-body-md leading-relaxed text-on-surface"
			>
				{renderSlice(cursor, text.length)}
			</p>,
		);
	}

	if (blocks.length === 0 && legacy.length === 0) return null;

	return (
		<div className="space-y-3">
			{blocks}
			{legacy.length > 0 ? (
				<div className="grid grid-cols-2 gap-2 md:grid-cols-3">
					{legacy.map((image, index) => (
						<NoteImage
							key={`legacy-${index}`}
							image={image}
							noteTitle={note.title}
							onOpen={() => openImage(image)}
						/>
					))}
				</div>
			) : null}
		</div>
	);
}

function NoteImage({
	image,
	noteTitle,
	onOpen,
}: {
	image: GamingNoteImage;
	noteTitle: string;
	onOpen: () => void;
}) {
	const { t } = useTranslation();
	const [state, setState] = useState<"loading" | "ready" | "error">("loading");
	const [attempt, setAttempt] = useState(0);
	const src =
		attempt > 0
			? `${image.url}${image.url.includes("?") ? "&" : "?"}vorynthRetry=${attempt}`
			: image.url;

	if (state === "error") {
		return (
			<div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-high p-3 text-center">
				<Icon
					name="broken_image"
					className="text-[22px] text-on-tertiary-container"
				/>
				<p className="font-body text-body-sm text-on-surface-variant">
					{t("gaming.imageLoadFailed")}
				</p>
				<Button
					variant="secondary"
					size="sm"
					icon="refresh"
					onClick={() => {
						setState("loading");
						setAttempt((current) => current + 1);
					}}
				>
					{t("gaming.imageReload")}
				</Button>
			</div>
		);
	}

	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={t("gaming.imageOpenAria", { game: noteTitle })}
			className="group relative block w-full overflow-hidden rounded-lg border border-outline-variant bg-surface-container-high text-start"
		>
			<span
				className={
					state === "ready"
						? "relative block w-full"
						: "relative block aspect-video w-full"
				}
			>
				{state === "loading" ? (
					<span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-surface-container-high p-2">
						<span className="font-mono text-[10px] text-on-surface-variant">
							{t("gaming.imageLoading")}
						</span>
					</span>
				) : null}
				<img
					key={attempt}
					src={src}
					alt={t("gaming.noteImageAlt", { game: noteTitle })}
					loading="lazy"
					decoding="async"
					fetchPriority="low"
					referrerPolicy="no-referrer"
					onLoad={() => setState("ready")}
					onError={() => setState("error")}
					className={
						state === "ready"
							? "block max-h-[32rem] w-full object-contain"
							: "absolute inset-0 h-full w-full object-contain opacity-0"
					}
				/>
				{state === "ready" ? (
					<span
						aria-hidden
						className="pointer-events-none absolute end-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface/90 text-on-surface-variant opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
					>
						<Icon name="zoom_in" className="text-[20px]" />
					</span>
				) : null}
			</span>
		</button>
	);
}

const STEAM_IMAGE_HOST = /^https:\/\/([a-z0-9-]+\.)*steamstatic\.com\//i;

/** Defense in depth: only https Steam-CDN images are ever rendered. */
function isSafeSteamImage(url: string): boolean {
	return (
		typeof url === "string" &&
		url.length > 0 &&
		url.length <= 2048 &&
		STEAM_IMAGE_HOST.test(url)
	);
}

function formatDate(ms: number, language: string): string {
	try {
		return new Date(ms).toLocaleDateString(language, {
			year: "numeric",
			month: "short",
			day: "numeric",
		});
	} catch {
		return new Date(ms).toISOString().slice(0, 10);
	}
}
