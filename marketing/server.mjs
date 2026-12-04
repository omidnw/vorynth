/**
 * server.mjs — Meridian Studio.
 *
 * A tiny zero-dependency web app so non-technical people can edit an
 * infographic's text and generate the GIF/MP4/poster from the browser.
 *
 *   node server.mjs            → serves the studio, opens the browser
 *   node server.mjs --port 5180 --no-open
 *
 * API:
 *   GET  /preview/<id>                  → generated animation HTML (live)
 *   GET  /preview/<id>/*                → infographic assets (screenshot…)
 *   GET  /api/infographics              → list with dist file info (+ template flag)
 *   GET  /api/infographics/<id>         → content.json
 *   PUT  /api/infographics/<id>         → save content.json
 *   POST /api/infographics/<id>/generate → start render job → {jobId}
 *   GET  /api/jobs/<jobId>              → {status, log, files}
 *   GET  /api/infographics/<id>/files/<name> → download dist file
 *   GET  /api/tasks                     → saved AI-task files (with target + status)
 *   POST /api/tasks/<file>/status       → mark done / reopen (data/studio.json)
 *   DELETE /api/tasks/<file>            → remove a task file
 */

import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, rmSync, copyFileSync, cpSync } from "node:fs";
import { dirname, join, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import { renderHtml, infographicDir } from "./lib/generate.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(ROOT, "public");
const PORT = (() => {
	const i = process.argv.indexOf("--port");
	return i !== -1 ? Number(process.argv[i + 1]) || 0 : 0;
})();
const NO_OPEN = process.argv.includes("--no-open");

const MIME = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".svg": "image/svg+xml",
	".mp4": "video/mp4",
	".woff2": "font/woff2",
};

const jobs = new Map(); // jobId -> { status, log, files, error }

// ---- tiny JSON state store ----
// Anything that must persist beyond plain files (here: which AI tasks are
// marked done) lives in data/studio.json — a plain, readable JSON file so
// backing up means copying it along with everything else.
const STATE_PATH = join(ROOT, "data", "studio.json");

function readState() {
	try { return JSON.parse(readFileSync(STATE_PATH, "utf8")); } catch { return {}; }
}

function writeState(state) {
	mkdirSync(dirname(STATE_PATH), { recursive: true });
	writeFileSync(STATE_PATH, JSON.stringify(state, null, "\t") + "\n");
}

/** Pull the interesting bits out of a saved task file (for the Tasks page). */
function parseTask(content) {
	const request = (content.split(/^## 2\. The user's request\r?\n/m)[1] || "").split(/^## /m)[0].trim();
	const section3 = (content.split(/^## 3\./m)[1] || "").split(/^## /m)[0];
	let target = null;
	let m = section3.match(/\*\*([^*]+)\*\* \(`([^`]+)`\)/);
	if (m) target = { name: m[1], id: m[2] };
	else if ((m = section3.match(/raw shell `([^`]+)`/))) target = { name: `raw shell ${m[1]}`, id: m[1] };
	else if ((m = content.match(/copy `([^`]+)` as/))) target = { name: m[1], id: m[1] };
	const kind = (content.match(/^## What to do\r?\n(CREATE|DUPLICATE|RENDER|DELETE|BUILD FROM TEMPLATE|EDIT or INVESTIGATE)/m) || [])[1] || "";
	return { request, target, kind };
}

function send(res, code, body, type = "application/json; charset=utf-8") {
	res.writeHead(code, { "Content-Type": type });
	res.end(body);
}

function listInfographics() {
	return readdirSync(join(ROOT, "infographics"), { withFileTypes: true })
		.filter((d) => d.isDirectory() && existsSync(join(ROOT, "infographics", d.name, "content.json")))
		.map((d) => {
			const dist = join(ROOT, "infographics", d.name, "dist");
			let files = [];
			if (existsSync(dist)) {
				files = readdirSync(dist)
					.filter((f) => f.endsWith(".gif") || f.endsWith(".mp4") || f.endsWith(".png"))
					.map((f) => ({ name: f, bytes: statSync(join(dist, f)).size }));
			}
			let content = null;
			try { content = JSON.parse(readFileSync(join(ROOT, "infographics", d.name, "content.json"), "utf8")); } catch {}
			// `template: true` folders are read-only starting points (marketplace);
			// everything else is the user's own work and shows in the studio list.
			return { id: d.name, name: content?.name ?? d.name, files, template: content?.template === true };
		});
}

function startJob(id) {
	const jobId = randomUUID().slice(0, 8);
	const job = { status: "running", log: [], files: [], error: null };
	jobs.set(jobId, job);
	const child = spawn(process.execPath, [join(ROOT, "lib", "pipeline.mjs"), id], { cwd: ROOT });
	child.stdout.on("data", (d) => job.log.push(d.toString()));
	child.stderr.on("data", (d) => job.log.push(d.toString()));
	child.on("close", (code) => {
		if (code === 0) {
			const dist = join(ROOT, "infographics", id, "dist");
			job.files = readdirSync(dist)
				.filter((f) => f.endsWith(".gif") || f.endsWith(".mp4") || f.endsWith(".png"))
				.map((f) => ({ name: f, bytes: statSync(join(dist, f)).size }));
			job.status = "done";
		} else {
			job.status = "error";
			job.error = job.log.join("").slice(-1500);
		}
	});
	return jobId;
}

const server = createServer(async (req, res) => {
	const url = new URL(req.url, `http://${req.headers.host}`);
	const path = decodeURIComponent(url.pathname);
	const method = req.method;

	try {
		// ---- studio UI ----
		if (method === "GET" && (path === "/" || path === "/index.html")) {
			return send(res, 200, readFileSync(join(PUBLIC, "index.html")), MIME[".html"]);
		}
		if (method === "GET" && path === "/studio.html") {
			return send(res, 200, readFileSync(join(PUBLIC, "studio.html")), MIME[".html"]);
		}
		if (method === "GET" && (path === "/templates.html" || path === "/tasks.html")) {
			return send(res, 200, readFileSync(join(PUBLIC, path.slice(1))), MIME[".html"]);
		}
		if (method === "GET" && path.startsWith("/static/")) {
			const file = join(PUBLIC, path.slice("/static/".length));
			if (!file.startsWith(PUBLIC) || !existsSync(file)) return send(res, 404, "not found", "text/plain");
			return send(res, 200, readFileSync(file), MIME[extname(file)] || "application/octet-stream");
		}

		// ---- live preview ----
		const previewMatch = path.match(/^\/preview\/([^/]+)(?:\/(.*))?$/);
		if (method === "GET" && previewMatch) {
			const [, id, rest] = previewMatch;
			const dir = infographicDir(id);
			if (!existsSync(join(dir, "content.json"))) return send(res, 404, "unknown infographic", "text/plain");
			if (!rest) return send(res, 200, renderHtml(id), MIME[".html"]);
			const file = join(dir, rest);
			if (!existsSync(file)) return send(res, 404, "not found", "text/plain");
			return send(res, 200, readFileSync(file), MIME[extname(file)] || "application/octet-stream");
		}

		// ---- API ----
		if (method === "GET" && path === "/api/meta") {
			return send(res, 200, JSON.stringify({
				root: ROOT,
				skill: join(ROOT, ".zcode", "skills", "animated-infographic"),
				infographicsDir: join(ROOT, "infographics"),
			}));
		}
		if (method === "GET" && path === "/api/infographics") {
			return send(res, 200, JSON.stringify(listInfographics()));
		}
		const infoMatch = path.match(/^\/api\/infographics\/([^/]+)$/);
		if (method === "GET" && infoMatch) {
			const content = readFileSync(join(infographicDir(infoMatch[1]), "content.json"), "utf8");
			return send(res, 200, content);
		}
		if (method === "PUT" && infoMatch) {
			let body = "";
			for await (const chunk of req) body += chunk;
			const content = JSON.parse(body);
			if (!content.id) content.id = infoMatch[1];
			mkdirSync(infographicDir(infoMatch[1]), { recursive: true });
			writeFileSync(join(infographicDir(infoMatch[1]), "content.json"), JSON.stringify(content, null, 2));
			return send(res, 200, JSON.stringify({ ok: true }));
		}
		const genMatch = path.match(/^\/api\/infographics\/([^/]+)\/generate$/);
		if (method === "POST" && genMatch) {
			const jobId = startJob(genMatch[1]);
			return send(res, 202, JSON.stringify({ jobId }));
		}
		const dupMatch = path.match(/^\/api\/infographics\/([^/]+)\/duplicate$/);
		if (method === "POST" && dupMatch) {
			const src = infographicDir(dupMatch[1]);
			if (!existsSync(join(src, "content.json"))) return send(res, 404, "unknown infographic", "text/plain");
			const { template, ...content } = JSON.parse(readFileSync(join(src, "content.json"), "utf8"));
			let id = `${dupMatch[1]}-copy`;
			let n = 1;
			while (existsSync(infographicDir(id))) id = `${dupMatch[1]}-copy${++n}`;
			const dst = infographicDir(id);
			mkdirSync(dst, { recursive: true });
			cpSync(src, dst, { recursive: true });
			if (existsSync(join(dst, "dist"))) rmSync(join(dst, "dist"), { recursive: true, force: true });
			writeFileSync(join(dst, "content.json"), JSON.stringify({ ...content, id, name: `${content.name} (copy)` }, null, 2));
			return send(res, 200, JSON.stringify({ id, ok: true }));
		}
		// start building from a template (marketplace): duplicate under a chosen name
		const useMatch = path.match(/^\/api\/infographics\/([^/]+)\/use$/);
		if (method === "POST" && useMatch) {
			let body = "";
			for await (const chunk of req) body += chunk;
			const { name } = JSON.parse(body || "{}");
			const src = infographicDir(useMatch[1]);
			if (!existsSync(join(src, "content.json"))) return send(res, 404, "unknown template", "text/plain");
			const base = (String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)) || "new-infographic";
			let id = base;
			let n = 2;
			while (existsSync(infographicDir(id))) id = `${base}-${n++}`;
			const dst = infographicDir(id);
			mkdirSync(dst, { recursive: true });
			cpSync(src, dst, { recursive: true });
			if (existsSync(join(dst, "dist"))) rmSync(join(dst, "dist"), { recursive: true, force: true });
			// a copy is the user's own work, never a template — drop the flag
			const { template, ...content } = JSON.parse(readFileSync(join(src, "content.json"), "utf8"));
			writeFileSync(join(dst, "content.json"), JSON.stringify({ ...content, id, name: name || base }, null, 2));
			return send(res, 200, JSON.stringify({ id, name: name || base, ok: true }));
		}
		if (method === "DELETE" && infoMatch) {
			const dir = infographicDir(infoMatch[1]);
			if (!existsSync(join(dir, "content.json"))) return send(res, 404, "unknown infographic", "text/plain");
			rmSync(dir, { recursive: true, force: true });
			return send(res, 200, JSON.stringify({ ok: true }));
		}
		if (method === "POST" && path === "/api/tasks") {
			let body = "";
			for await (const chunk of req) body += chunk;
			const { content } = JSON.parse(body);
			if (typeof content !== "string" || !content.trim()) return send(res, 400, JSON.stringify({ error: "empty task" }));
			const tasksDir = join(ROOT, "tasks");
			mkdirSync(tasksDir, { recursive: true });
			const slug = (content.split("\n").find((l) => l.startsWith("# ")) || "task")
				.replace(/^# /, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) || "task";
			const base = `${new Date().toISOString().slice(0, 10)}-${slug}`;
			let file = `${base}.md`;
			let n = 2;
			while (existsSync(join(tasksDir, file))) file = `${base}-${n++}.md`;
			writeFileSync(join(tasksDir, file), content);
			return send(res, 200, JSON.stringify({ ok: true, path: `tasks/${file}` }));
		}
		if (method === "GET" && path === "/api/tasks") {
			const dir = join(ROOT, "tasks");
			const statuses = readState().tasks || {};
			const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")).sort().reverse() : [];
			return send(res, 200, JSON.stringify(files.map((file) => {
				const full = join(dir, file);
				const content = readFileSync(full, "utf8");
				return {
					file,
					created: statSync(full).mtime.toISOString(),
					bytes: statSync(full).size,
					done: statuses[file]?.done === true,
					...parseTask(content),
					content,
				};
			})));
		}
		const taskStatusMatch = path.match(/^\/api\/tasks\/([\w.-]+\.md)\/status$/);
		if (method === "POST" && taskStatusMatch) {
			let body = "";
			for await (const chunk of req) body += chunk;
			const { done } = JSON.parse(body || "{}");
			const state = readState();
			state.tasks = state.tasks || {};
			state.tasks[taskStatusMatch[1]] = { ...(state.tasks[taskStatusMatch[1]] || {}), done: done === true };
			writeState(state);
			return send(res, 200, JSON.stringify({ ok: true }));
		}
		const taskMatch = path.match(/^\/api\/tasks\/([\w.-]+\.md)$/);
		if (method === "DELETE" && taskMatch) {
			const file = join(ROOT, "tasks", taskMatch[1]);
			if (!existsSync(file)) return send(res, 404, "unknown task", "text/plain");
			rmSync(file);
			const state = readState();
			if (state.tasks?.[taskMatch[1]]) {
				delete state.tasks[taskMatch[1]];
				writeState(state);
			}
			return send(res, 200, JSON.stringify({ ok: true }));
		}
		const fileMatch = path.match(/^\/api\/infographics\/([^/]+)\/files\/(.+)$/);
		if (method === "GET" && fileMatch) {
			const file = join(infographicDir(fileMatch[1]), "dist", fileMatch[2]);
			if (!existsSync(file)) return send(res, 404, "not found", "text/plain");
			return send(res, 200, readFileSync(file), MIME[extname(file)] || "application/octet-stream");
		}
		const jobMatch = path.match(/^\/api\/jobs\/([^/]+)$/);
		if (method === "GET" && jobMatch) {
			const job = jobs.get(jobMatch[1]);
			if (!job) return send(res, 404, "unknown job", "text/plain");
			return send(res, 200, JSON.stringify({ status: job.status, log: job.log, files: job.files, error: job.error }));
		}

		return send(res, 404, "not found", "text/plain");
	} catch (e) {
		return send(res, 500, JSON.stringify({ error: e.message }));
	}
});

server.listen(PORT, "127.0.0.1", () => {
	const port = server.address().port;
	const url = `http://127.0.0.1:${port}/`;
	console.log(`Meridian Studio → ${url}`);
	if (!NO_OPEN) openBrowser(url);
});

/** Open the default browser on macOS / Windows / Linux. */
function openBrowser(url) {
	const cmd =
		process.platform === "darwin" ? ["open", url]
		: process.platform === "win32" ? ["cmd", "/c", "start", "", url]
		: ["xdg-open", url];
	try {
		spawn(cmd[0], cmd.slice(1), { stdio: "ignore", detached: true }).unref();
	} catch {}
}
