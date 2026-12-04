/**
 * generate.mjs — fill an infographic template with content.json.
 *
 * The template is pure HTML/CSS with {{TOKEN}} placeholders; this turns it
 * into a ready-to-preview/capture HTML file. Tokens are generic dotted paths:
 * `{{ACT1.KICKER}}` → `content.act1.kicker` (case-insensitive), so any
 * template may define its own content schema. `{{NOTES_HTML}}` and
 * `{{STEPS_HTML}}` keep assembling the todays-brief blocks (fixed positions,
 * editable labels), so non-technical editors only touch content.json.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** Resolve an infographic directory by id. */
export function infographicDir(id) {
	return join(ROOT, "infographics", id);
}

/** Load content.json for an infographic. */
export function loadContent(id) {
	const p = join(infographicDir(id), "content.json");
	return JSON.parse(readFileSync(p, "utf8"));
}

/** The four fixed step icons (SVG bodies, viewBox 0 0 24 24). */
const ICONS = {
	collect: '<path d="M4 4h16v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M12 8v7"/><path d="m9 11 3 3 3-3"/>',
	clean: '<path d="M12 4l2.2 5.8L20 12l-5.8 2.2L12 20l-2.2-5.8L4 12l5.8-2.2z"/><path d="M19 4l.7 1.8L21.5 6.5l-1.8.7L19 9l-.7-1.8-1.8-.7 1.8-.7z"/>',
	context: '<path d="M21 12a8.5 8.5 0 0 1-8.6 8.4 8.6 8.6 0 0 1-3.5-.7L4 21l1.4-4.9A8.4 8.4 0 0 1 3.5 12 8.5 8.5 0 0 1 12 3.6a8.5 8.5 0 0 1 9 8.4z"/><path d="M12 9v4"/><path d="M10 11h4"/>',
	rank: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
	clock: '<path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"/><path d="M12 6v6l4 2"/>',
};

/** Build the sticky-note block (up to 9 notes, pastel colors rotate). */
function notesHtml(notes) {
	const colors = ["", "sage", "blush", "sky"];
	return (notes || [])
		.slice(0, 9)
		.map((label, i) => {
			const cls = colors[i % 4] ? ` ${colors[i % 4]}` : "";
			return `\t\t<div class="note-wrap n${i + 1}"><div class="note${cls}" data-anim>${esc(label)}</div></div>`;
		})
		.join("\n");
}

/** Build the Act-2 step cards + outcome card. */
function stepsHtml(c) {
	const steps = (c.steps || []).slice(0, 4);
	const html = steps
		.map((step, i) => {
			const icon = ICONS[step.icon] || ICONS.collect;
			return [
				`\t\t<div class="step-wrap s${i + 1}"><div class="step" data-anim>`,
				`\t\t\t<div class="step-ic"><svg viewBox="0 0 24 24">${icon}</svg></div>`,
				`\t\t\t<div class="step-t">${esc(step.title)}</div>`,
				`\t\t\t<div class="step-s">${esc(step.sub)}</div>`,
				`\t\t</div></div>`,
			].join("\n");
		})
		.join("\n");
	const out = c.outcome || {};
	const icon = ICONS.clock;
	return `${html}
		<div class="fout-wrap"><div class="fout" data-anim>
			<div class="step-ic"><svg viewBox="0 0 24 24">${icon}</svg></div>
			<div class="step-t">${esc(out.title)}</div>
			<div class="step-s">${esc(out.sub)}</div>
		</div></div>`;
}

function esc(s) {
	return String(s ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

/** Resolve a {{TOKEN}} against content: special blocks first, then a dotted path. */
function tokenValue(content, token) {
	if (token === "NOTES_HTML") return notesHtml(content.act1 && content.act1.notes);
	if (token === "STEPS_HTML") return stepsHtml(content.act2);
	const v = token
		.toLowerCase()
		.split(".")
		.reduce((o, k) => (o == null ? undefined : o[k]), content);
	return v == null ? undefined : esc(v);
}

/** Render the full HTML for an infographic id (or an inline content object). */
export function renderHtml(idOrContent) {
	const content =
		typeof idOrContent === "string" ? loadContent(idOrContent) : idOrContent;
	const dir = infographicDir(content.id);
	let html = readFileSync(join(dir, "template.html"), "utf8");

	// Inline the external stylesheet so file:// capture and the browser
	// preview both get reliable CSS without CORS or timing issues.
	try {
		const css = readFileSync(join(dir, "style.css"), "utf8");
		html = html.replace(
			'<link rel="stylesheet" href="style.css" />',
			`<style>${css}</style>`,
		);
	} catch { /* no style.css — templates with inline <style> still work */ }

	// Unknown tokens are left literal so a leftover {{TOKEN}} stays visible
	// and gets caught by validation instead of silently vanishing.
	html = html.replace(/\{\{([A-Z][A-Z0-9_.]*)\}\}/g, (m, token) => {
		const v = tokenValue(content, token);
		return v == null ? m : v;
	});

	// Inline local image assets as base64 data URIs so the preview works
	// from both file:// and HTTP (studio server) without path issues.
	html = html.replace(/src="(assets\/[^"]+)"/g, (m, rel) => {
		const file = join(dir, rel);
		if (!existsSync(file)) return m;
		const ext = extname(file).toLowerCase();
		const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif", ".webp": "image/webp" }[ext] || "application/octet-stream";
		const b64 = readFileSync(file).toString("base64");
		return `src="data:${mime};base64,${b64}"`;
	});

	return html;
}

/** Write a preview HTML file next to the infographic (used by capture). */
export function writePreview(id) {
	const dir = infographicDir(id);
	const html = renderHtml(id);
	mkdirSync(dir, { recursive: true });
	const out = join(dir, "preview.html");
	writeFileSync(out, html);
	return out;
}
