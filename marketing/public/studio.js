/* Meridian Studio — list, editor, preview, render job, Ask-the-AI. */

const state = {
	id: null,
	content: null,
	list: [],
	meta: null,
	jobTimer: null,
	deleteArmed: null,
};

const $ = (sel) => document.querySelector(sel);
const els = {
	list: $("#list"),
	editorTitle: $("#editor-title"),
	generate: $("#generate-btn"),
	preview: $("#preview"),
	openFull: $("#open-full"),
	saveIndicator: $("#save-indicator"),
	panel: $("#generate-panel"),
	bar: $("#progress-bar"),
	log: $("#job-log"),
	downloads: $("#downloads"),
	listEl: $("#download-list"),
	askBtn: $("#ask-btn"),
	askModal: $("#ask-modal"),
	askInput: $("#ask-input"),
	presets: $("#presets"),
	prepare: $("#prepare-btn"),
	closeAsk: $("#close-ask"),
	taskOut: $("#task-out"),
	taskText: $("#task-text"),
	copyBtn: $("#copy-btn"),
	copyPathBtn: $("#copy-path-btn"),
	taskPath: $("#task-path"),
};

/* ---------- boot ---------- */

async function boot() {
	setupPresets();
	els.askBtn.addEventListener("click", () => openAsk());
	els.closeAsk.addEventListener("click", closeAsk);
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && !els.askModal.hidden) closeAsk();
	});
	els.askModal.addEventListener("click", (e) => {
		if (e.target === els.askModal) closeAsk();
	});
	els.prepare.addEventListener("click", prepareTask);
	els.copyBtn.addEventListener("click", () =>
		copyText(els.taskText.textContent, els.copyBtn),
	);
	els.copyPathBtn.addEventListener("click", () =>
		copyText(els.taskPath.dataset.path ?? "", els.copyPathBtn),
	);
	els.generate.addEventListener("click", generate);
	state.meta = await api("/api/meta");
	await refreshList();
	// coming from the Templates marketplace: open the freshly created copy
	const wanted = new URLSearchParams(location.search).get("select");
	if (wanted && state.list.some((i) => i.id === wanted)) await select(wanted);
}

async function refreshList() {
	// templates are read-only starting points (marketplace) — the studio list
	// is the user's own infographics only
	state.list = (await api("/api/infographics")).filter((i) => !i.template);
	renderList();
	// land users on a real (rendered) infographic first, not the raw skeleton
	if (!state.id && state.list.length) {
		const preferred = state.list.find((i) => i.files.length) ?? state.list[0];
		await select(preferred.id);
	}
	if (!state.list.length) {
		els.editorTitle.textContent = "No infographics yet";
		els.generate.disabled = true;
	}
}

/* ---------- list panel ---------- */

function renderList() {
	if (!state.list.length) {
		els.list.innerHTML =
			'<p class="list-empty">No infographics yet — describe one in "✱ Ask the AI" and let it build it.</p>';
		return;
	}
	els.list.innerHTML = state.list
		.map((item) => {
			const st = item.files.length
				? `<div class="st done" title="${esc(item.files.map((f) => f.name).join(", "))}">rendered ✓ — GIF · MP4 · poster</div>`
				: `<div class="st">not rendered yet</div>`;
			const active = item.id === state.id ? " active" : "";
			return `<div class="item${active}" data-id="${item.id}">
				<div class="it"><span class="nm">${esc(item.name)}</span></div>
				<div class="id">${esc(item.id)}</div>
				${st}
				<div class="acts">
					<button class="btn btn-small act-edit">Edit</button>
					<button class="btn btn-small act-dup">Duplicate</button>
					<button class="btn btn-small btn-danger act-del" data-id="${item.id}">Delete</button>
				</div>
			</div>`;
		})
		.join("");
	els.list.querySelectorAll(".item").forEach((card) => {
		card.addEventListener("click", (e) => {
			if (e.target.closest("button")) return;
			select(card.dataset.id);
		});
		card
			.querySelector(".act-edit")
			.addEventListener("click", () => select(card.dataset.id));
		card.querySelector(".act-dup").addEventListener("click", async () => {
			try {
				const res = await api(
					`/api/infographics/${card.dataset.id}/duplicate`,
					{ method: "POST" },
				);
				await refreshList();
				await select(res.id);
				toast("Duplicate created");
			} catch (e) {
				toast(e.message, true);
			}
		});
		card
			.querySelector(".act-del")
			.addEventListener("click", (e) => confirmDelete(e, card.dataset.id));
	});
}

async function confirmDelete(e, id) {
	const btn = e.currentTarget;
	if (state.deleteArmed !== id) {
		state.deleteArmed = id;
		btn.textContent = "Really delete?";
		btn.classList.add("confirm");
		setTimeout(() => {
			if (state.deleteArmed === id) {
				state.deleteArmed = null;
				btn.textContent = "Delete";
				btn.classList.remove("confirm");
			}
		}, 3500);
		return;
	}
	state.deleteArmed = null;
	try {
		await api(`/api/infographics/${id}`, { method: "DELETE" });
		if (state.id === id) {
			state.id = null;
			state.content = null;
		}
		await refreshList();
		toast("Deleted");
	} catch (e) {
		toast(e.message, true);
	}
}

/* ---------- select / form ---------- */

async function select(id) {
	clearTimeout(saveTimer); // don't let a pending autosave race the switch
	state.id = id;
	state.content = await api(`/api/infographics/${id}`);
	els.editorTitle.textContent = state.content.name ?? id;
	els.generate.disabled = false;
	buildForm(state.content);
	fillForm(state.content);
	refreshPreview();
	renderList(); // refresh the active highlight
}

/* ---------- schema-driven form ----------
   The form is generated from each template's content.json shape, so every
   template layout (todays-brief's acts, or a brand-new circuit layout) gets
   editable fields without touching this file. */

const LABELS = {
	"brand.wordmark": "Wordmark",
	"brand.tagline": "Tagline",
	"brand.logo": "Logo file",
	caption: "Footer caption",
	"act1.kicker": "Small label",
	"act1.h1_1": "Headline — line 1",
	"act1.h1_2": "Headline — line 2",
	"act1.sub": "Subtitle",
	"act1.notes": "Notes on the sticky notes",
	"act2.kicker": "Small label",
	"act2.h1_1": "Headline — line 1",
	"act2.h1_2": "Headline — line 2",
	"act2.sub": "Subtitle",
	"act2.outcome.title": "Title",
	"act2.outcome.sub": "Subtitle",
	"act3.kicker": "Small label",
	"act3.h1_1": "Headline — line 1",
	"act3.h1_2": "Headline — line 2",
	"act3.sub": "Subtitle",
	"act3.screenshot": "Screenshot file",
	"act3.note": "Handwritten note",
	"act3.caption": "Caption",
	title: "Title",
	sub: "Subtitle",
	label: "Label",
	name: "Name",
	kicker: "Small label",
	h1_1: "Headline — line 1",
	h1_2: "Headline — line 2",
};

const PLACEHOLDERS = {
	"brand.wordmark": "YOURBRAND",
	"brand.tagline": "Something short and true.",
	"brand.logo": "assets/logo.png",
	"act1.kicker": "01 · The Feeling",
	"act1.h1_1": "Your feed",
	"act1.h1_2": "never sleeps.",
	"act1.sub": "Articles, alerts, and updates land every day.",
	caption: "One line · under the result · sums it up",
};

const SECTION_LABELS = {
	brand: "Brand",
	name: "Infographic name",
	caption: "Footer caption",
	act1: "Page 1 — The Feeling",
	act2: "Page 2 — How It Works",
	act3: "Page 3 — The Result",
	scene1: "Scene 1 — headline & story",
	scene2: "Scene 2 — headline & story",
	cards: "Cards",
	lanes: "Lanes (label → line → cards)",
	chips: "Chips",
	items: "List items",
	stats: "Stat cards",
	milestones: "Milestones",
	slides: "Slides",
	before: "Before scene",
	after: "After scene",
};

function friendlyLabel(key, path) {
	return (
		LABELS[path] ||
		key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
	);
}

function isLeaf(v) {
	return typeof v === "string" || typeof v === "number";
}
function isStrArray(v) {
	return Array.isArray(v) && v.every((x) => typeof x === "string");
}
function isObjArray(v) {
	return (
		Array.isArray(v) && v.length && v.every((x) => x && typeof x === "object")
	);
}

function buildForm(content) {
	// `template` is a marker for the marketplace, not an editable field — it
	// stays in state.content so autosave round-trips it untouched.
	const topKeys = Object.keys(content).filter(
		(k) => k !== "id" && k !== "template",
	);
	let num = 0;
	$("#form").innerHTML = topKeys
		.map((key) => {
			const badge = key === "brand" ? "✦" : String(++num);
			const summary = SECTION_LABELS[key] || friendlyLabel(key, key);
			return `<details class="section" open><summary><span class="num">${badge}</span> ${esc(summary)}</summary>${groupHtml(content, key, key)}</details>`;
		})
		.join("");
}

function groupHtml(obj, key, path) {
	const value = obj[key];
	if (isLeaf(value)) {
		const file = /(logo|screenshot|shot|image|\.(png|jpe?g|svg)$)/i.test(path)
			? " — file inside the infographic's assets/"
			: "";
		return `<label>${esc(friendlyLabel(key, path))}${file}<input name="${esc(path)}" placeholder="${esc(PLACEHOLDERS[path] ?? "")}" /></label>`;
	}
	if (isStrArray(value)) {
		return `<label>${esc(friendlyLabel(key, path))} (comma-separated)<input name="${esc(path)}" data-array="1" /></label>`;
	}
	if (isObjArray(value)) {
		// fixed icons in steps are layout choices, not text — only expose labels
		return `<div class="steps">${value
			.map(
				(item, i) =>
					`<fieldset class="step-card"><legend>${esc(friendlyLabel(key, path))} ${i + 1}</legend>${Object.keys(
						item,
					)
						.filter((k) => k !== "icon")
						.map((k) => groupHtml(item, k, `${path}.${i}.${k}`))
						.join("")}</fieldset>`,
			)
			.join("")}</div>`;
	}
	if (value && typeof value === "object") {
		return Object.keys(value)
			.map((k) => groupHtml(value, k, `${path}.${k}`))
			.join("");
	}
	return "";
}

function fillForm(content) {
	for (const input of document.querySelectorAll("input[name]")) {
		const v = get(content, input.name);
		input.value = Array.isArray(v) ? v.join(", ") : (v ?? "");
	}
}

function get(obj, path) {
	return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function set(obj, path, value) {
	const keys = path.split(".");
	let o = obj;
	for (let i = 0; i < keys.length - 1; i++) {
		if (o[keys[i]] == null) o[keys[i]] = {};
		o = o[keys[i]];
	}
	o[keys[keys.length - 1]] = value;
}

function readForm() {
	const content = structuredClone(state.content);
	for (const input of document.querySelectorAll("input[name]")) {
		const raw = input.value.trim();
		if (input.dataset.array) {
			set(
				content,
				input.name,
				raw
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean),
			);
		} else {
			set(content, input.name, raw);
		}
	}
	return content;
}

/* ---------- autosave + preview ---------- */

let saveTimer = null;
document.addEventListener("input", (e) => {
	if (!e.target.matches("input[name]")) return;
	clearTimeout(saveTimer);
	els.saveIndicator.textContent = "Saving…";
	els.saveIndicator.classList.remove("ok");
	saveTimer = setTimeout(save, 350);
});

async function save() {
	try {
		state.content = readForm();
		await api(`/api/infographics/${state.id}`, {
			method: "PUT",
			body: JSON.stringify(state.content),
		});
		els.saveIndicator.textContent = "All changes saved ✓";
		els.saveIndicator.classList.add("ok");
		refreshPreview();
	} catch (e) {
		els.saveIndicator.textContent = "Save failed — check the server";
		toast(e.message, true);
	}
}

function refreshPreview() {
	els.preview.src = `/preview/${state.id}?v=${Date.now()}`;
	els.openFull.href = `/preview/${state.id}`;
	fitPreview();
}

/* ---------- preview hover-to-pause ---------- */

let previewAnims = null;

function getPreviewAnims() {
	if (previewAnims) return previewAnims;
	try {
		const doc =
			els.preview.contentDocument || els.preview.contentWindow?.document;
		if (!doc) return null;
		previewAnims = doc.getAnimations({ subtree: true });
		return previewAnims;
	} catch {
		return null;
	}
}

const shell = document.querySelector(".preview-shell");
if (shell) {
	shell.addEventListener("mouseenter", () => {
		const anims = getPreviewAnims();
		if (anims) anims.forEach((a) => a.pause());
	});
	shell.addEventListener("mouseleave", () => {
		const anims = getPreviewAnims();
		if (anims) anims.forEach((a) => a.play());
	});
}

els.preview.addEventListener("load", () => {
	previewAnims = null;
});

function fitPreview() {
	const shell = document.querySelector(".preview-shell");
	if (!shell) return;
	const scale = shell.clientWidth / 1920;
	els.preview.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitPreview);

/* ---------- generate (render job) ---------- */

async function generate() {
	if (!state.id) return;
	await save();
	els.generate.disabled = true;
	els.panel.hidden = false;
	els.downloads.hidden = true;
	els.log.textContent = "";
	setBar(0);
	try {
		const res = await api(`/api/infographics/${state.id}/generate`, {
			method: "POST",
		});
		poll(res.jobId);
	} catch (e) {
		els.generate.disabled = false;
		toast(e.message, true);
	}
}

async function poll(jobId) {
	clearInterval(els.jobTimer);
	els.jobTimer = setInterval(async () => {
		try {
			const job = await api(`/api/jobs/${jobId}`);
			els.log.textContent = job.log.join("").slice(-2000);
			els.log.scrollTop = els.log.scrollHeight;
			setBar(job.status === "done" ? 100 : 45 + Math.random() * 20);
			if (job.status === "done" || job.status === "error") {
				clearInterval(els.jobTimer);
				els.generate.disabled = false;
				if (job.status === "done") {
					showDownloads(job.files);
					refreshList();
					toast("Render complete ✓");
				} else {
					els.log.textContent += "\n⚠ failed — see log above";
					toast("Render failed — see the log", true);
				}
			}
		} catch {}
	}, 1200);
}

function showDownloads(files) {
	els.panel.hidden = true;
	els.downloads.hidden = false;
	els.listEl.innerHTML = files
		.map((f) => {
			const mb = (f.bytes / 1048576).toFixed(1);
			const label = f.name.endsWith("poster.png")
				? "Poster image"
				: f.name.replace(/-loop\.(gif|mp4)$/, "");
			return `<a class="dl" href="/api/infographics/${state.id}/files/${f.name}" download>
				<span class="name">${esc(label)}</span>
				<span class="meta">${mb} MB</span><span class="go">↓</span>
			</a>`;
		})
		.join("");
}

function setBar(pct) {
	els.bar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
}

/* ---------- Ask the AI (creative mode) ----------
   The gallery + prompt building live in task-builder.js (shared with the
   Templates marketplace page). */

const PRESETS = [
	"Make a new infographic about …",
	"Creative: build one about … — pick the best template yourself",
	"Change the words on page 2 of …",
	"Something looks off with the layout — fix it",
	"Duplicate today's brief for a new topic and rename it",
	"Render … and tell me the file sizes",
];

function setupPresets() {
	els.presets.innerHTML = PRESETS.map(
		(p) => `<button class="chip" type="button">${esc(p)}</button>`,
	).join("");
	els.presets.querySelectorAll(".chip").forEach((chip) => {
		chip.addEventListener("click", () => {
			els.askInput.value = chip.textContent;
			els.askInput.focus();
		});
	});
}

function openAsk() {
	els.askModal.hidden = false;
	els.taskOut.hidden = true;
	document.body.classList.add("modal-open");
	els.askInput.focus();
}

function closeAsk() {
	els.askModal.hidden = true;
	document.body.classList.remove("modal-open");
	els.askBtn.focus();
}

async function prepareTask() {
	const prompt = els.askInput.value.trim();
	if (!prompt) {
		els.askInput.focus();
		return;
	}
	const markdown = buildTask(prompt);
	els.taskText.textContent = markdown;
	els.taskOut.hidden = false;
	els.taskPath.textContent = "";
	els.taskPath.dataset.path = "";
	try {
		const res = await api("/api/tasks", {
			method: "POST",
			body: JSON.stringify({ content: markdown }),
		});
		const abs = `${state.meta.root}/${res.path}`;
		els.taskPath.textContent = `saved to ${abs}`;
		els.taskPath.dataset.path = abs;
	} catch (e) {
		els.taskPath.textContent = "saving failed — you can still copy below";
		toast(e.message, true);
	}
}

function buildTask(prompt) {
	return TaskBuilder.buildTask({
		root: state.meta.root,
		list: state.list,
		selectedId: state.id,
		prompt,
	});
}

/* ---------- helpers ---------- */

async function api(path, opts = {}) {
	const res = await fetch(path, {
		headers: { "Content-Type": "application/json" },
		...opts,
	});
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return res.json();
}

function esc(s) {
	return String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
}

async function copyText(text, btn) {
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		const ta = document.createElement("textarea");
		ta.value = text;
		document.body.appendChild(ta);
		ta.select();
		document.execCommand("copy");
		ta.remove();
	}
	if (btn) {
		const old = btn.textContent;
		btn.textContent = "Copied ✓";
		setTimeout(() => (btn.textContent = old), 1500);
	}
}

function toast(msg, isError) {
	const el = document.createElement("div");
	el.className = "toast" + (isError ? " error" : "");
	el.textContent = msg;
	document.body.appendChild(el);
	setTimeout(() => {
		el.classList.add("out");
		setTimeout(() => el.remove(), 350);
	}, 2200);
}

boot();
