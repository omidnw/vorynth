/**
 * encode.mjs — PNG frames → GIF + MP4 + poster via ffmpeg (child_process).
 *
 * Handles this Mac's broken Homebrew ffmpeg (8.1 wants libx265.215, which
 * x265 4.2 removed) by pointing DYLD_LIBRARY_PATH at the 4.1 keg when the
 * stock binary fails to load — no system changes.
 */

import { spawnSync } from "node:child_process";
import { execSync } from "node:child_process";
import { existsSync, copyFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Detect a working ffmpeg argv (stock binary, else the x265 4.1 keg). */
function resolveFfmpeg() {
	if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0) {
		return ["ffmpeg"];
	}
	try {
		const kegs = execSync("ls -d /opt/homebrew/Cellar/x265/*/lib 2>/dev/null || true")
			.toString().trim().split("\n").filter(Boolean);
		for (const keg of kegs) {
			const candidate = ["env", `DYLD_LIBRARY_PATH=${keg}`, "ffmpeg"];
			if (spawnSync(candidate[0], [...candidate.slice(1), "-version"], { stdio: "ignore" }).status === 0) {
				return candidate;
			}
		}
	} catch {}
	return ["ffmpeg"];
}

const FF = resolveFfmpeg();

export function hasFfmpeg() {
	return spawnSync(FF[0], [...FF.slice(1), "-version"], { stdio: "ignore" }).status === 0;
}

function run(args) {
	const r = spawnSync(FF[0], [...FF.slice(1), ...args], { stdio: ["ignore", "ignore", "pipe"], maxBuffer: 16 * 1024 * 1024 });
	if (r.status !== 0) {
		throw new Error(`ffmpeg failed (${r.status}): ${r.stderr.toString().slice(0, 800)}`);
	}
}

/**
 * Encode a frame sequence into a folder.
 * @param {string} framesDir  directory with frame-0000.png …
 * @param {string} outDir     destination for <base>.gif / .mp4 / poster.png
 * @param {object} opts       { fps=20, dur=15, gifW=960, gifH=540, base="todays-loop", posterAt=.55 }
 * @returns {Array<{name:string, bytes:number, path:string}>}
 */
export function encode(framesDir, outDir, opts = {}) {
	const { fps = 20, dur = 15, gifW = 960, gifH = 540, base = "todays-loop", posterAt = 0.55 } = opts;
	const input = join(framesDir, "frame-%04d.png");
	const gif = join(outDir, `${base}.gif`);
	const mp4 = join(outDir, `${base}.mp4`);
	const poster = join(outDir, "poster.png");

	// GIF — two-pass palette for quality
	run([
		"-y", "-loglevel", "error", "-framerate", String(fps), "-i", input,
		"-vf", `fps=${fps},scale=${gifW}:${gifH}:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff:max_colors=256[p];[b][p]paletteuse=dither=sierra2_4a`,
		gif,
	]);
	// MP4 — LinkedIn native video
	run([
		"-y", "-loglevel", "error", "-framerate", String(fps), "-i", input,
		"-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
		mp4,
	]);
	// Poster — a stable content moment, before the end-brand sting. This keeps
	// gallery cards useful instead of showing an almost empty logo frame.
	const posterRatio = Math.min(0.95, Math.max(0.05, Number(posterAt) || 0.55));
	const idx = String(Math.round(dur * fps * posterRatio)).padStart(4, "0");
	const posterSrc = join(framesDir, `frame-${idx}.png`);
	if (existsSync(posterSrc)) copyFileSync(posterSrc, poster);

	return [
		{ name: `${base}.gif`, bytes: statSync(gif).size, path: gif },
		{ name: `${base}.mp4`, bytes: statSync(mp4).size, path: mp4 },
		{ name: "poster.png", bytes: statSync(poster).size, path: poster },
	];
}
