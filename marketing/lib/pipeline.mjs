/**
 * pipeline.mjs — full render of an infographic:
 *   generate preview.html → headless Chrome → deterministic frames
 *   (lib/capture.mjs) → ffmpeg GIF/MP4/poster (lib/encode.mjs).
 *
 * Usable as a CLI:  node lib/pipeline.mjs <id> [--probe] [--fps 20] [--dur 15]
 * or programmatically:  runPipeline(id, opts)
 */

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createTcpServer } from "node:net";

import { writePreview, infographicDir, loadContent } from "./generate.mjs";
import { encode } from "./encode.mjs";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function freePort() {
	return new Promise((resolve, reject) => {
		const srv = createTcpServer();
		srv.listen(0, "127.0.0.1", () => {
			const port = srv.address().port;
			srv.close(() => resolve(port));
		});
		srv.on("error", reject);
	});
}

async function waitForPort(port, timeoutMs = 30000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		try {
			const res = await fetch(`http://127.0.0.1:${port}/json/version`);
			if (res.ok) return;
		} catch {}
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Chrome debug port ${port} never came up`);
}

function runNode(args) {
	const r = spawnSync(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024 });
	if (r.status !== 0) {
		throw new Error(`node ${args[0]} failed: ${r.stderr.toString().slice(0, 800)}`);
	}
	return r.stdout.toString();
}

/**
 * Render an infographic end-to-end.
 * @param {string} id infographic id
 * @param {object} opts { fps=20, dur=15, gifW=960, gifH=540, probe=false }
 * @param {(line:string)=>void} [log] progress callback
 * @returns {Promise<{files: Array<{name:string,bytes:number,path:string}>}>}
 */
export async function runPipeline(id, opts = {}, log = () => {}) {
	const { fps = 20, dur = 15, gifW = 960, gifH = 540, probe = false } = opts;
	const infoDir = infographicDir(id);
	const framesDir = join(tmpdir(), `vorynth-frames-${id}-${Date.now()}`);
	const profileDir = join(tmpdir(), `vorynth-chrome-${id}-${Date.now()}`);
	const port = await freePort();
	let chrome;

	try {
		// 1. generate the preview HTML the animation will be captured from
		const preview = writePreview(id);
		const content = loadContent(id);
		const url = `file://${preview}`;
		log(`preview: ${preview}`);

		// 2. optional DOM probe (cheap sanity gate)
		if (probe) {
			chrome = launchChrome(port, profileDir, url);
			await waitForPort(port);
			log(runNode([join(ROOT, "lib", "capture.mjs"), "probe", "2.0,6.5,12.0,14.2", "--out", join(framesDir, "probe"), "--port", String(port)]));
			killChrome(chrome);
			chrome = undefined;
		}

		// 3. capture deterministic frames
		mkdirSync(framesDir, { recursive: true });
		chrome = launchChrome(port, profileDir, url);
		await waitForPort(port);
		log(runNode([
			join(ROOT, "lib", "capture.mjs"), "render", framesDir,
			"--fps", String(fps), "--dur", String(dur), "--port", String(port),
		]));
		killChrome(chrome);
		chrome = undefined;

		// 4. encode GIF/MP4/poster into the infographic's dist/
		const outDir = join(infoDir, "dist");
		mkdirSync(outDir, { recursive: true });
		const files = encode(framesDir, outDir, { fps, dur, gifW, gifH, base: `${id}-loop`, posterAt: content.poster_at });
		for (const f of files) log(`${f.name}: ${(f.bytes / 1048576).toFixed(1)} MB`);
		return { files };
	} finally {
		if (chrome) killChrome(chrome);
		rmSync(framesDir, { recursive: true, force: true });
		rmSync(profileDir, { recursive: true, force: true });
	}
}

function launchChrome(port, profileDir, url) {
	rmSync(profileDir, { recursive: true, force: true });
	const child = spawn(CHROME, [
		"--headless=new",
		`--remote-debugging-port=${port}`,
		`--user-data-dir=${profileDir}`,
		"--window-size=1920,1080",
		"--hide-scrollbars",
		"--force-color-profile=srgb",
		"--disable-background-networking", "--disable-default-apps", "--disable-extensions", "--no-first-run",
		url,
	], { stdio: "ignore" });
	return child;
}

function killChrome(child) {
	try { child.kill("SIGKILL"); } catch {}
}

// ---- CLI ----
if (import.meta.url === `file://${process.argv[1]}`) {
	const id = process.argv[2];
	if (!id) {
		console.error("usage: node lib/pipeline.mjs <id> [--probe] [--fps 20] [--dur 15]");
		process.exit(1);
	}
	const args = process.argv.slice(3);
	const opts = {
		probe: args.includes("--probe"),
		fps: Number(args[args.indexOf("--fps") + 1] ?? 20),
		dur: Number(args[args.indexOf("--dur") + 1] ?? 15),
	};
	runPipeline(id, opts, (l) => console.log(l))
		.then(({ files }) => console.log("== done ==", files.map((f) => f.name).join(", ")))
		.catch((e) => { console.error(e.message); process.exit(1); });
}
