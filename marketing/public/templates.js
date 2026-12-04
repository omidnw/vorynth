/* Meridian Studio — Templates marketplace.
   One grid of every template (designed layouts + blank shells), drawn from
   the API's `template` flag. Hover a card to watch the live animation;
   Start building forks it, Build with AI prepares an external-AI prompt. */

const state = { meta: null, list: [], filter: "all", query: "" };

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function esc(s) {
	return String(s ?? "").replace(
		/[&<>"']/g,
		(c) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
				c
			],
	);
}

async function api(path, opts = {}) {
	const res = await fetch(path, {
		headers: { "Content-Type": "application/json" },
		...opts,
	});
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return res.json();
}

/* ---------- template metadata ---------- */

const RAW_DESCS = {
	example: {
		layout:
			"the minimal skeleton: one scene, headline, three cards, brand sting",
		good: "an entirely new composition",
		example: "a deliberately blank place to begin",
		motion: "your own global timeline",
	},
	"raw-circuit": {
		layout:
			"radial system shell with a hexagonal core and three connected modules",
		good: "a custom hub or system explainer",
		example: "your own center and three roles",
		motion: "routes propagate outward",
	},
	"raw-stack": {
		layout: "exploded three-layer stack with dimensional plates",
		good: "layers, foundations, or a product stack",
		example: "your own layers assembling into one system",
		motion: "plates descend and lock",
	},
	"raw-slider": {
		layout: "three-frame filmstrip with a synchronized position rail",
		good: "a staged journey or short sequence",
		example: "your own start, build, and outcome",
		motion: "camera-like frame progression",
	},
	"raw-checklist": {
		layout: "editorial pinboard with three connected notes",
		good: "a practical guide or evidence trail",
		example: "your own concept in three pinned notes",
		motion: "notes land and threads draw",
	},
};

/** Display order: designed layouts first (gallery order), blank shells last. */
function templateCards() {
	const byId = Object.fromEntries(state.list.map((i) => [i.id, i]));
	const cards = [];
	for (const g of TaskBuilder.GALLERY) {
		if (byId[g.id]) cards.push({ ...g, info: byId[g.id], blank: false });
	}
	for (const id of TaskBuilder.RAW_SHELLS) {
		if (byId[id])
			cards.push({
				id,
				category: "Blank shell",
				...(RAW_DESCS[id] || {
					layout: "blank shell with placeholder words",
					good: "any topic — fill everything in",
					example: "start from your own story",
					motion: "your own motion",
				}),
				info: byId[id],
				blank: true,
			});
	}
	// any other flagged folder a user drops in still shows up
	for (const i of state.list) {
		if (!cards.some((c) => c.id === i.id))
			cards.push({ id: i.id, layout: "", good: "", info: i, blank: false });
	}
	return cards;
}

function cardMatches(card) {
	if (state.filter === "blank" && !card.blank) return false;
	if (
		state.filter !== "all" &&
		state.filter !== "blank" &&
		card.category?.toLowerCase() !== state.filter
	)
		return false;
	if (!state.query) return true;
	const hay = [
		card.id,
		card.info.name,
		card.family,
		card.category,
		card.layout,
		card.good,
		card.example,
		card.motion,
		card.blank ? "blank" : "",
	]
		.join(" ")
		.toLowerCase();
	return hay.includes(state.query);
}

/* ---------- boot + render ---------- */

async function boot() {
	state.meta = await api("/api/meta");
	state.list = (await api("/api/infographics")).filter((i) => i.template);
	$("#tpl-search").addEventListener("input", (e) => {
		state.query = e.target.value.trim().toLowerCase();
		renderGrid();
	});
	$("#tpl-filter").addEventListener("click", (e) => {
		const chip = e.target.closest(".chip");
		if (!chip) return;
		state.filter = chip.dataset.filter;
		$$("#tpl-filter .chip").forEach((c) =>
			c.classList.toggle("active", c === chip),
		);
		renderGrid();
	});
	renderGrid();
}

function renderGrid() {
	const cards = templateCards().filter(cardMatches);
	$("#tpl-empty").hidden = cards.length > 0;
	$("#tpl-count").textContent =
		`${cards.length} ${cards.length === 1 ? "template" : "templates"}`;
	$("#tpl-grid").innerHTML = cards.map(cardHtml).join("");
}

function cardHtml({
	id,
	family,
	category,
	layout,
	good,
	example,
	motion,
	info,
	blank,
}) {
	const hasPoster = (info.files || []).some((f) => f.name === "poster.png");
	const bytes =
		(info.files || []).find((f) => f.name === "poster.png")?.bytes ?? 0;
	const poster = hasPoster
		? `<img class="poster" src="/api/infographics/${id}/files/poster.png?v=${bytes}" alt="${esc(info.name || id)} preview" loading="lazy" />`
		: "";
	const noPrev = hasPoster
		? ""
		: `<div class="nopreview">Preview not rendered</div>`;
	const badge = `<span class="type-badge${blank ? " raw" : ""}">${esc(category || (blank ? "Blank shell" : "Template"))}</span>`;
	return `<div class="tcard${blank ? " raw" : ""}" data-id="${esc(id)}">
		<div class="thumb" data-id="${esc(id)}" role="button" tabindex="0" aria-label="Play or replay ${esc(info.name || id)} preview">${poster}${noPrev}${badge}<span class="play-hint" title="Play or replay preview" aria-hidden="true">↻</span></div>
		<div class="tbody">
			<div class="tname">${esc(info.name || id)}</div>
			<div class="tid">${esc(id)}</div>
			${family ? `<p class="tfamily">${esc(family)}</p>` : ""}
			${layout ? `<p class="tdesc">${esc(layout)}</p>` : ""}
			${good ? `<span class="good">good for: ${esc(good)}</span>` : ""}
			${example ? `<p class="texample"><b>Example:</b> ${esc(example)}</p>` : ""}
			${motion ? `<p class="tmotion">Motion: ${esc(motion)}</p>` : ""}
			<div class="start">
				<input class="new-name" placeholder="Name your new infographic — e.g. Release Process" aria-label="Name for the new infographic" />
				<button class="btn btn-primary act-use" type="button">Start building</button>
			</div>
			<button class="btn act-ai" type="button">✱ Build with AI instead</button>
			<div class="ai-panel" hidden>
				<textarea class="ai-desc" rows="4" placeholder="Describe what you want — a sentence or a long brief, English or Persian. The AI gets this template plus your words."></textarea>
				<button class="btn btn-primary act-prepare" type="button">Prepare the prompt</button>
				<div class="ai-out" hidden>
					<pre class="ai-text"></pre>
					<div class="ai-actions">
						<button class="btn btn-primary act-copy" type="button">Copy</button>
						<button class="btn act-download" type="button">Copy path</button>
						<span class="ai-path hint"></span>
					</div>
				</div>
			</div>
		</div>
	</div>`;
}

/* ---------- interactions ---------- */

function playPreview(thumb, restart = false) {
	if (!thumb || (!restart && thumb.querySelector("iframe"))) return;
	thumb.querySelector("iframe")?.remove();
	const id = thumb.dataset.id;
	const iframe = document.createElement("iframe");
	iframe.title = `${id} live preview`;
	iframe.src = `/preview/${id}?replay=${Date.now()}`;
	thumb.appendChild(iframe);
	fitThumb(iframe);
	thumb.classList.add("playing");
	return iframe;
}

document.addEventListener("mouseover", (e) => {
	playPreview(e.target.closest(".thumb"));
});

// The live preview is disposable: leaving the thumbnail restores its poster,
// so a later hover always starts the loop from a clean first frame.
document.addEventListener("mouseout", (e) => {
	const thumb = e.target.closest(".thumb");
	if (!thumb || thumb.contains(e.relatedTarget)) return;
	thumb.querySelector("iframe")?.remove();
	thumb.classList.remove("playing");
});

document.addEventListener("keydown", (e) => {
	const thumb = e.target.closest(".thumb");
	if (!thumb || !["Enter", " "].includes(e.key)) return;
	e.preventDefault();
	playPreview(thumb, true);
});

function fitThumb(iframe) {
	const w = iframe.parentElement.clientWidth;
	iframe.style.transform = `scale(${w / 1920})`;
}
window.addEventListener("resize", () => {
	$$(".thumb iframe").forEach(fitThumb);
});

document.addEventListener("click", async (e) => {
	const preview = e.target.closest(".thumb");
	if (preview) return playPreview(preview, true);
	const useBtn = e.target.closest(".act-use");
	if (useBtn) return startBuilding(useBtn.closest(".tcard"));

	const aiBtn = e.target.closest(".act-ai");
	if (aiBtn) {
		const panel = aiBtn.closest(".tcard").querySelector(".ai-panel");
		panel.hidden = !panel.hidden;
		if (!panel.hidden) panel.querySelector(".ai-desc").focus();
		return;
	}

	const prepBtn = e.target.closest(".act-prepare");
	if (prepBtn) return preparePrompt(prepBtn.closest(".tcard"));

	const copyBtn = e.target.closest(".act-copy");
	if (copyBtn)
		return copyText(
			copyBtn.closest(".tcard").querySelector(".ai-text").textContent,
			copyBtn,
		);

	const pathBtn = e.target.closest(".act-download");
	if (pathBtn)
		return copyText(
			pathBtn.closest(".tcard").querySelector(".ai-path").dataset.path ?? "",
			pathBtn,
		);
});

async function startBuilding(card) {
	const id = card.dataset.id;
	const input = card.querySelector(".new-name");
	const name = input.value.trim();
	if (!name) {
		input.focus();
		toast("Give your new infographic a name first");
		return;
	}
	try {
		const res = await api(`/api/infographics/${id}/use`, {
			method: "POST",
			body: JSON.stringify({ name }),
		});
		location.href = `/studio.html?select=${encodeURIComponent(res.id)}`;
	} catch (err) {
		toast(err.message, true);
	}
}

async function preparePrompt(card) {
	const id = card.dataset.id;
	const name = card.querySelector(".new-name").value.trim();
	const desc = card.querySelector(".ai-desc").value.trim();
	if (!desc) {
		card.querySelector(".ai-desc").focus();
		toast("Describe what you want first");
		return;
	}
	const markdown = TaskBuilder.buildTemplateTask({
		root: state.meta.root,
		templateId: id,
		name: name || undefined,
		prompt: desc,
	});
	const out = card.querySelector(".ai-out");
	out.hidden = false;
	card.querySelector(".ai-text").textContent = markdown;
	const pathEl = card.querySelector(".ai-path");
	pathEl.textContent = "";
	pathEl.dataset.path = "";
	try {
		const res = await api("/api/tasks", {
			method: "POST",
			body: JSON.stringify({ content: markdown }),
		});
		const abs = `${state.meta.root}/${res.path}`;
		pathEl.textContent = `saved to ${abs}`;
		pathEl.dataset.path = abs;
	} catch (err) {
		pathEl.textContent = "saving failed — you can still copy below";
		toast(err.message, true);
	}
}

/* ---------- helpers (same as studio) ---------- */

async function copyText(text, btn) {
	if (!text) return;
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
