import {
	useCallback,
	useEffect,
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import {
	currentFullscreenElement,
	exitBrowserFullscreen,
	requestBrowserFullscreen,
} from "@/features/gaming/video-fullscreen.js";

/**
 * Vorynth's trailer player (v1.8.6).
 *
 * The native `<video controls>` UI does not match the app's design language and
 * cannot be themed, so the trailer modal renders its own control bar: play,
 * seek with a buffered indicator, time, volume, and fullscreen. HLS streams
 * still play through the element itself (WebKit decodes them natively).
 *
 * Fullscreen targets the player element itself (video + controls). The macOS
 * webview only exposes the element API because the desktop shell compiles
 * wry's `macos-private-api` feature; if a platform still refuses the request,
 * the player expands to fill the webview instead of doing nothing.
 */

const SKIP_SECONDS = 5;
const VOLUME_STEP = 0.05;

function formatTime(value: number): string {
	if (!Number.isFinite(value) || value < 0) return "0:00";
	const total = Math.floor(value);
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = total % 60;
	return hours > 0
		? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
		: `${minutes}:${String(seconds).padStart(2, "0")}`;
}

const SLIDER_CLASS = cn(
	"absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent outline-none",
	"[&::-webkit-slider-runnable-track]:h-full [&::-webkit-slider-runnable-track]:bg-transparent",
	"[&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:-translate-y-[3px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary",
	"[&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-primary/60",
);

export interface VideoPlayerProps {
	/** Playable source (HLS playlist, MP4, or WebM). */
	src: string;
	/** Poster shown before playback and while paused at the start. */
	poster?: string | null;
	/** Accessible name for the player region. */
	title: string;
	/** Called when the media element cannot play the source. */
	onPlaybackError?: () => void;
}

export function VideoPlayer({
	src,
	poster,
	title,
	onPlaybackError,
}: VideoPlayerProps) {
	const { t } = useTranslation();
	const containerRef = useRef<HTMLDivElement>(null);
	const videoRef = useRef<HTMLVideoElement>(null);
	const [playing, setPlaying] = useState(false);
	const [started, setStarted] = useState(false);
	const [time, setTime] = useState(0);
	const [duration, setDuration] = useState(0);
	const [buffered, setBuffered] = useState(0);
	const [volume, setVolume] = useState(1);
	const [muted, setMuted] = useState(false);
	const [immersive, setImmersive] = useState(false);
	const [fullscreenBusy, setFullscreenBusy] = useState(false);
	const enteredElement = useRef(false);

	// Keep the control in sync when the browser/OS exits fullscreen (Esc or
	// WebKit's async prefixed events).
	useEffect(() => {
		const onChange = () => {
			if (currentFullscreenElement() === containerRef.current) {
				setImmersive(true);
				return;
			}
			enteredElement.current = false;
			setImmersive(false);
		};
		document.addEventListener("fullscreenchange", onChange);
		document.addEventListener("webkitfullscreenchange", onChange);
		return () => {
			document.removeEventListener("fullscreenchange", onChange);
			document.removeEventListener("webkitfullscreenchange", onChange);
		};
	}, []);

	// Closing the modal/trailer while fullscreen must leave element fullscreen.
	useEffect(
		() => () => {
			if (enteredElement.current) {
				enteredElement.current = false;
				void exitBrowserFullscreen();
			}
		},
		[],
	);

	// A new source is a new session: reset the local transport state.
	useEffect(() => {
		setPlaying(false);
		setStarted(false);
		setTime(0);
		setDuration(0);
		setBuffered(0);
	}, [src]);

	const play = useCallback(() => {
		const video = videoRef.current;
		if (!video) return;
		const result = video.play();
		// Older WebKit returns undefined; modern engines return a promise that
		// rejects when autoplay policy blocks — never surface an unhandled one.
		if (result && typeof result.catch === "function") {
			result.catch(() => undefined);
		}
	}, []);

	const pause = useCallback(() => {
		videoRef.current?.pause();
	}, []);

	const togglePlay = useCallback(() => {
		const video = videoRef.current;
		if (!video) return;
		if (video.paused || video.ended) play();
		else pause();
	}, [pause, play]);

	const seekTo = useCallback((next: number) => {
		const video = videoRef.current;
		if (!video) return;
		const max =
			Number.isFinite(video.duration) && video.duration > 0
				? video.duration
				: Number.POSITIVE_INFINITY;
		const target = Math.min(Math.max(next, 0), max);
		video.currentTime = target;
		setTime(target);
	}, []);

	const seekBy = useCallback(
		(seconds: number) => {
			const video = videoRef.current;
			if (!video) return;
			seekTo(video.currentTime + seconds);
		},
		[seekTo],
	);

	const changeVolume = useCallback((next: number) => {
		const video = videoRef.current;
		if (!video) return;
		const value = Math.min(Math.max(next, 0), 1);
		video.volume = value;
		video.muted = value === 0;
		setVolume(value);
		setMuted(value === 0);
	}, []);

	const toggleMute = useCallback(() => {
		const video = videoRef.current;
		if (!video) return;
		const next = !video.muted;
		video.muted = next;
		setMuted(next);
	}, []);

	const exitFullscreen = useCallback(async () => {
		if (
			enteredElement.current ||
			currentFullscreenElement() === containerRef.current
		) {
			enteredElement.current = false;
			await exitBrowserFullscreen();
		}
		setImmersive(false);
	}, []);

	const toggleFullscreen = useCallback(async () => {
		if (fullscreenBusy) return;
		if (immersive) {
			await exitFullscreen();
			return;
		}
		setFullscreenBusy(true);
		try {
			// Fullscreen the player element itself (video + controls), never the
			// application window. The fill layout goes on first so a refused
			// request still expands the player inside the webview.
			setImmersive(true);
			const container = containerRef.current;
			if (container) {
				enteredElement.current = await requestBrowserFullscreen(container);
			}
		} finally {
			setFullscreenBusy(false);
		}
	}, [exitFullscreen, fullscreenBusy, immersive]);

	// Escape leaves immersive playback instead of closing the whole modal.
	// When element fullscreen is active the browser exits it on Escape; we only
	// swallow the event so the modal stays open.
	useEffect(() => {
		if (!immersive) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			event.stopPropagation();
			if (!currentFullscreenElement()) void exitFullscreen();
		};
		window.addEventListener("keydown", onKey, true);
		return () => window.removeEventListener("keydown", onKey, true);
	}, [immersive, exitFullscreen]);

	const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (event.target instanceof HTMLInputElement) return;
		switch (event.key) {
			case " ":
			case "k":
				event.preventDefault();
				togglePlay();
				break;
			case "m":
				event.preventDefault();
				toggleMute();
				break;
			case "f":
				event.preventDefault();
				void toggleFullscreen();
				break;
			case "ArrowLeft":
				event.preventDefault();
				seekBy(-SKIP_SECONDS);
				break;
			case "ArrowRight":
				event.preventDefault();
				seekBy(SKIP_SECONDS);
				break;
			case "ArrowUp":
				event.preventDefault();
				changeVolume(volume + VOLUME_STEP);
				break;
			case "ArrowDown":
				event.preventDefault();
				changeVolume(volume - VOLUME_STEP);
				break;
			default:
				break;
		}
	};

	const playedPercent =
		duration > 0 ? Math.min((time / duration) * 100, 100) : 0;
	const bufferedPercent =
		duration > 0 ? Math.min((buffered / duration) * 100, 100) : 0;

	return (
		<div
			ref={containerRef}
			tabIndex={0}
			role="group"
			aria-label={title}
			onKeyDown={onKeyDown}
			className={cn(
				"relative bg-black outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",
				immersive &&
					"fixed inset-0 z-[120] flex h-full w-full flex-col justify-center",
				"[&:fullscreen]:flex [&:fullscreen]:h-full [&:fullscreen]:w-full [&:fullscreen]:flex-col [&:fullscreen]:justify-center",
			)}
		>
			<video
				ref={videoRef}
				key={src}
				src={src}
				poster={poster ?? undefined}
				playsInline
				preload="metadata"
				onClick={togglePlay}
				onDoubleClick={() => void toggleFullscreen()}
				onPlay={() => {
					setPlaying(true);
					setStarted(true);
				}}
				onPause={() => setPlaying(false)}
				onEnded={() => setPlaying(false)}
				onError={onPlaybackError}
				onLoadedMetadata={(event) => {
					setDuration(event.currentTarget.duration);
					setVolume(event.currentTarget.volume);
					setMuted(event.currentTarget.muted);
				}}
				onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
				onProgress={(event) => {
					const video = event.currentTarget;
					const ranges = video.buffered;
					if (ranges.length > 0) {
						setBuffered(ranges.end(ranges.length - 1));
					}
				}}
				className={cn(
					"w-full bg-black",
					immersive ? "h-full max-h-none object-contain" : "max-h-[70vh]",
				)}
			/>

			{!started && !playing ? (
				<span className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white shadow-lg">
						<Icon name="play_arrow" className="text-[36px]" />
					</span>
				</span>
			) : null}

			<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pb-2 pt-8 text-white">
				<div className="flex items-center gap-2">
					<span className="font-mono text-[11px] tabular-nums text-white/80">
						{formatTime(time)}
					</span>
					<div className="relative flex h-6 flex-1 items-center">
						<span className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
							<span
								className="absolute inset-y-0 start-0 bg-white/40"
								style={{ width: `${bufferedPercent}%` }}
							/>
							<span
								className="absolute inset-y-0 start-0 bg-primary"
								style={{ width: `${playedPercent}%` }}
							/>
						</span>
						<input
							type="range"
							min={0}
							max={duration > 0 ? duration : 0}
							step={0.1}
							value={Math.min(time, duration || 0)}
							onChange={(event) => seekTo(Number(event.target.value))}
							aria-label={t("gaming.videoSeek")}
							className={SLIDER_CLASS}
						/>
					</div>
					<span className="font-mono text-[11px] tabular-nums text-white/80">
						{formatTime(duration)}
					</span>
				</div>

				<div className="mt-1 flex flex-wrap items-center gap-1">
					<button
						type="button"
						onClick={togglePlay}
						aria-label={
							playing ? t("gaming.videoPause") : t("gaming.videoPlay")
						}
						aria-pressed={playing}
						className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
					>
						<Icon
							name={playing ? "pause" : "play_arrow"}
							className="text-[22px]"
						/>
					</button>
					<button
						type="button"
						onClick={toggleMute}
						aria-label={muted ? t("gaming.videoUnmute") : t("gaming.videoMute")}
						aria-pressed={muted}
						className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
					>
						<Icon
							name={muted || volume === 0 ? "volume_off" : "volume_up"}
							className="text-[20px]"
						/>
					</button>
					<div className="relative flex h-6 w-20 items-center">
						<span className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
							<span
								className="absolute inset-y-0 start-0 bg-primary"
								style={{ width: `${(muted ? 0 : volume) * 100}%` }}
							/>
						</span>
						<input
							type="range"
							min={0}
							max={1}
							step={VOLUME_STEP}
							value={muted ? 0 : volume}
							onChange={(event) => changeVolume(Number(event.target.value))}
							aria-label={t("gaming.videoVolume")}
							className={SLIDER_CLASS}
						/>
					</div>
					<span className="flex-1" />
					<button
						type="button"
						onClick={() => void toggleFullscreen()}
						aria-label={
							immersive
								? t("gaming.videoExitFullscreen")
								: t("gaming.videoFullscreen")
						}
						aria-pressed={immersive}
						className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
					>
						<Icon
							name={immersive ? "fullscreen_exit" : "fullscreen"}
							className="text-[22px]"
						/>
					</button>
				</div>
			</div>
		</div>
	);
}
