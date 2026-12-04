#!/usr/bin/env node
/**
 * Meridian infographic frame capture — dependency-free CDP client.
 *
 * Deterministic rendering: the stylesheet's @keyframes rules are parsed and
 * replayed through the Web Animations API as PAUSED animations, then seeked
 * to `currentTime = t * 1000` per frame. A paused seek holds the exact frame,
 * so capture time never drifts and every frame is pixel-perfect.
 *
 * (Why not negative animation-delay? Chrome preserves an animation's current
 * time when the delay changes, so the delay approach silently played the
 * animation in real time — see the git history of this file.)
 *
 * Requires: Chrome running with --remote-debugging-port=9222 on the URL
 * (see render.sh). Node >= 22 (built-in WebSocket).
 *
 * Usage:
 *   node capture.mjs render <outDir> [--fps N] [--dur S] [--port P]
 *   node capture.mjs probe <t1,t2,...> [--out file] [--port P]   (dev check: DOM state + pngs)
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number.parseInt(process.argv.find((a, i) => process.argv[i - 1] === "--port") ?? "9222", 10);
const WIDTH = 1920;
const HEIGHT = 1080;

function arg(name, dflt) {
	const i = process.argv.indexOf(`--${name}`);
	return i !== -1 ? process.argv[i + 1] : dflt;
}

/* ---------------- tiny CDP client ---------------- */

async function getPageWs() {
	const res = await fetch(`http://127.0.0.1:${PORT}/json`);
	const targets = await res.json();
	const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
	if (!page) throw new Error(`No page target on port ${PORT} — is Chrome running?`);
	return page.webSocketDebuggerUrl;
}

class Cdp {
	constructor(wsUrl) {
		this.ws = new WebSocket(wsUrl);
		this.id = 0;
		this.pending = new Map();
	}
	async open() {
		await new Promise((res, rej) => {
			this.ws.onopen = res;
			this.ws.onerror = rej;
		});
		this.ws.onmessage = (ev) => {
			const msg = JSON.parse(ev.data);
			if (msg.id && this.pending.has(msg.id)) {
				const { resolve, reject } = this.pending.get(msg.id);
				this.pending.delete(msg.id);
				msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
			}
		};
	}
	send(method, params = {}) {
		const id = ++this.id;
		this.ws.send(JSON.stringify({ id, method, params }));
		return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
	}
	close() { try { this.ws.close(); } catch {} }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function evalJs(cdp, expression) {
	const r = await cdp.send("Runtime.evaluate", { expression, returnByValue: true });
	return r.result.value;
}

async function screenshot(cdp, path) {
	const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
	writeFileSync(path, Buffer.from(r.data, "base64"));
}

/** Boot the page, then replace CSS animations with paused seekable ones. */
async function connect() {
	const cdp = new Cdp(await getPageWs());
	await cdp.open();
	await cdp.send("Page.enable");
	await cdp.send("Runtime.enable");
	await cdp.send("Log.enable");
	await cdp.send("Emulation.setDeviceMetricsOverride", {
		width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false,
	});
	for (let i = 0; i < 100; i++) {
		const ready = await evalJs(cdp, "document.readyState");
		if (ready === "complete") break;
		await sleep(50);
	}
	await sleep(500); // settle: layout, fonts, image decode
	await initAnims(cdp);
	return cdp;
}

const INIT = `(() => {
	const camel = (p) => p.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
	const kf = {};
	for (const sheet of document.styleSheets) {
		let rules;
		try { rules = sheet.cssRules; } catch { continue; }
		for (const rule of rules) {
			if (rule.type !== CSSRule.KEYFRAMES_RULE) continue;
			kf[rule.name] = Array.from(rule.cssRules).flatMap((k) => {
				const frame = {};
				for (const p of k.style) {
					const v = k.style.getPropertyValue(p);
					if (p === "animation-timing-function") {
						if (v) frame.easing = v; // WAAPI segment easing
						continue;
					}
					// WAAPI keyframe properties are camelCase — "stroke-dashoffset"
					// would be silently ignored, killing every stroke-draw animation.
					frame[camel(p)] = v;
				}
				// CSS allows grouped stops such as 0%, 89%. CSSOM keeps them
				// in one rule, while WAAPI needs one numeric offset per frame.
				return k.keyText.split(",").map((key) => ({
					...frame,
					offset: parseFloat(key) / 100,
				}));
			}).sort((a, b) => a.offset - b.offset);
		}
	}
	const anims = [];
	for (const el of document.querySelectorAll("[data-anim]")) {
		const name = getComputedStyle(el).animationName;
		if (!kf[name]) continue;
		// Read the duration BEFORE killing the CSS animation — after
		// style.animation="none" the computed duration is 0s.
		const dur = parseFloat(getComputedStyle(el).animationDuration) * 1000 || 10000;
		el.style.animation = "none"; // kill the stylesheet-driven animation
		const anim = el.animate(kf[name], { duration: dur, fill: "both" });
		anim.pause();
		anims.push(anim);
	}
	window.__anims = anims;
	return JSON.stringify({ names: Object.keys(kf), count: anims.length });
})()`;

async function initAnims(cdp) {
	const res = await evalJs(cdp, INIT);
	const info = JSON.parse(res);
	if (!info.count) throw new Error("No animations initialized — check [data-anim] / keyframes");
	return info;
}

/** Show the animation at global time t (seconds). */
async function seek(cdp, t) {
	await evalJs(cdp, `for (const a of window.__anims) a.currentTime = ${t} * 1000`);
	await sleep(20); // let style recalc settle (paused, so no drift)
}

/* ---------------- commands ---------------- */

const cmd = process.argv[2];

if (cmd === "render") {
	const outDir = process.argv[3];
	const fps = Number(arg("fps", "24"));
	const dur = Number(arg("dur", "10"));
	mkdirSync(outDir, { recursive: true });
	const cdp = await connect();
	const frames = Math.round(dur * fps);
	console.log(`capturing ${frames} frames @ ${fps}fps, ${dur}s — output ${outDir}`);
	for (let i = 0; i < frames; i++) {
		const t = i / fps;
		await seek(cdp, t);
		await screenshot(cdp, join(outDir, `frame-${String(i).padStart(4, "0")}.png`));
		if (i % 40 === 0) console.log(`  ${i}/${frames} (t=${t.toFixed(2)}s)`);
	}
	cdp.close();
	console.log("done");
} else if (cmd === "probe") {
		const times = process.argv[3].split(",").map(Number);
		const out = arg("out", "probe");
		mkdirSync(out, { recursive: true });
		const cdp = await connect();
		const selectors = (arg("selectors") || "")
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean)
			.length
			? arg("selectors").split(",").map((s) => s.trim()).filter(Boolean)
			: [".k1", ".h1a", ".sub1", ".person", ".bubble", ".note",
				".k2", ".h1b", ".flowline", ".step", ".fout",
				".k3", ".h1c", ".shot-frame", ".stamp-ring", ".caption", ".sting .sword"];
	for (const t of times) {
		await seek(cdp, t);
		const state = await evalJs(cdp, `JSON.stringify(${JSON.stringify(selectors)}.map(s => {
			const el = document.querySelector(s);
			if (!el) return { s, missing: true };
			const cs = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			return { s, op: +cs.opacity, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
		}))`);
		const png = join(out, `probe-${t.toFixed(2).replace(".", "-")}.png`);
		await screenshot(cdp, png);
		console.log(`\n=== t=${t}s ===`);
		for (const row of JSON.parse(state)) {
			if (row.missing) console.log(`  ${row.s.padEnd(14)} MISSING`);
			else console.log(`  ${row.s.padEnd(14)} op=${row.op.toFixed(2)} rect=${row.x},${row.y} ${row.w}x${row.h}`);
		}
		console.log(`  saved ${png}`);
	}
	cdp.close();
} else {
	console.error("usage: capture.mjs render <outDir> [--fps N] [--dur S] | probe <t,t,...> [--out file]");
	process.exit(1);
}
