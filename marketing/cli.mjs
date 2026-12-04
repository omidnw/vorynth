#!/usr/bin/env node
/**
 * cli.mjs — small command-line face for the Marketing Studio.
 *
 *   node cli.mjs list                 → list infographics + their dist files
 *   node cli.mjs open [id]            → start the studio server (opens browser)
 *   node cli.mjs render <id> [--probe]→ render GIF/MP4/poster headless
 *   node cli.mjs new <id> --name "…"  → scaffold a new infographic
 *   node cli.mjs backup               → tar.gz of all your work (see README)
 */

import { mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { infographicDir } from "./lib/generate.mjs";
import { runPipeline } from "./lib/pipeline.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const cmd = process.argv[2];

if (cmd === "list") {
	const dirs = readdirSync(join(ROOT, "infographics"), { withFileTypes: true })
		.filter((d) => d.isDirectory() && existsSync(join(ROOT, "infographics", d.name, "content.json")));
	if (!dirs.length) {
		console.log("no infographics yet — run: node cli.mjs new <id>");
		process.exit(0);
	}
	for (const d of dirs) {
		const content = JSON.parse(readFileSync(join(ROOT, "infographics", d.name, "content.json"), "utf8"));
		const mark = content.template ? " (template)" : "";
		const dist = join(ROOT, "infographics", d.name, "dist");
		const files = existsSync(dist) ? readdirSync(dist).filter((f) => /\.(gif|mp4|png)$/.test(f)) : [];
		const mb = (n) => (n > 0 ? ` (${(statSync(join(dist, n)).size / 1048576).toFixed(1)} MB)` : "");
		console.log(`${d.name}${mark}${files.length ? "  →  " + files.map((f) => f + mb(f)).join(", ") : "  (no render yet)"}`);
	}
} else if (cmd === "open") {
	process.argv = [process.argv[0], join(ROOT, "server.mjs")];
	await import(join(ROOT, "server.mjs"));
} else if (cmd === "render") {
	const id = process.argv[3];
	if (!id) { console.error("usage: node cli.mjs render <id> [--probe]"); process.exit(1); }
	await runPipeline(id, { probe: process.argv.includes("--probe") }, (l) => console.log(l));
	console.log("== done ==");
} else if (cmd === "new") {
	const id = process.argv[3];
	if (!id) { console.error("usage: node cli.mjs new <id> --name \"Nice title\""); process.exit(1); }
	const name = process.argv[process.argv.indexOf("--name") + 1] ?? id;
	const dir = infographicDir(id);
	if (existsSync(join(dir, "content.json"))) { console.error(`"${id}" already exists`); process.exit(1); }
	mkdirSync(dir, { recursive: true });
	mkdirSync(join(dir, "assets"), { recursive: true });
	// scaffold from the raw `example` skeleton, not from a real infographic
	copyFileSync(join(ROOT, "infographics", "example", "template.html"), join(dir, "template.html"));
	copyFileSync(join(ROOT, "infographics", "example", "assets", "README.md"), join(dir, "assets", "README.md"));
	const skeleton = JSON.parse(readFileSync(join(ROOT, "infographics", "example", "content.json"), "utf8"));
	writeFileSync(join(dir, "content.json"), JSON.stringify({ ...skeleton, id, name }, null, 2));
	console.log(`created ${dir} (from the raw example skeleton)`);
	console.log("read infographics/" + id + "/assets/README.md, drop a screenshot + logo, then: node cli.mjs open");
} else if (cmd === "backup") {
	// Everything the user made: infographics (sources + renders), prepared AI
	// tasks, and the small JSON state (task done-marks). Written OUTSIDE the
	// folder so a backup never packs itself.
	const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
	const out = join(dirname(ROOT), `marketing-backup-${stamp}.tar.gz`);
	const items = ["infographics", "tasks", "data"].filter((d) => existsSync(join(ROOT, d)));
	if (!items.length) {
		console.log("nothing to back up yet — no infographics, tasks, or state found");
		process.exit(0);
	}
	const r = spawnSync("tar", ["-czf", out, "-C", ROOT, ...items], { stdio: ["ignore", "ignore", "pipe"] });
	if (r.status !== 0) {
		console.error("tar failed:", (r.stderr || "").toString().slice(0, 400));
		process.exit(1);
	}
	console.log(`backup written: ${out}`);
	console.log(`(${items.join(", ")} — restore by extracting over a fresh marketing/ folder; see README → Backup & restore)`);
} else {
	console.error(`usage: node cli.mjs {list|open|render <id>|new <id>|backup}`);
	process.exit(1);
}
