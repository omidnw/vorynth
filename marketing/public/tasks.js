/* Meridian Studio — AI Tasks page.
   Lists the saved tasks/*.md prompts: what was asked, which infographic or
   template each targets, copy / copy-path, done-toggle (data/studio.json),
   and delete. */

const state = {
	meta: null,
	tasks: [],
	filter: "all",
	query: "",
	deleteArmed: null,
};

const $ = (sel) => document.querySelector(sel);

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

async function boot() {
	state.meta = await api("/api/meta");
	await refresh();
	$("#task-search").addEventListener("input", (e) => {
		state.query = e.target.value.trim().toLowerCase();
		render();
	});
	$("#task-filter").addEventListener("click", (e) => {
		const chip = e.target.closest(".chip");
		if (!chip) return;
		state.filter = chip.dataset.filter;
		[...$("#task-filter").children].forEach((c) =>
			c.classList.toggle("active", c === chip),
		);
		render();
	});
}

async function refresh() {
	state.tasks = await api("/api/tasks");
	render();
}

function taskMatches(t) {
	if (state.filter === "open" && t.done) return false;
	if (state.filter === "done" && !t.done) return false;
	if (!state.query) return true;
	const hay = [t.request, t.file, t.target?.id, t.target?.name, t.kind]
		.join(" ")
		.toLowerCase();
	return hay.includes(state.query);
}

function render() {
	const tasks = state.tasks.filter(taskMatches);
	const list = $("#task-list");
	if (!state.tasks.length) {
		list.innerHTML = `<div class="task-empty">No AI tasks yet. Prepare one from the
			<a href="/templates.html">Templates</a> page (<strong>✱ Build with AI</strong> on any card) or the
			studio's <strong>✱ Ask the AI</strong> — it lands here, saved to a file you can point your AI at.</div>`;
		return;
	}
	if (!tasks.length) {
		list.innerHTML = `<div class="task-empty">Nothing matches that search.</div>`;
		return;
	}
	list.innerHTML = tasks.map(taskHtml).join("");
}

function taskHtml(t) {
	const date = new Date(t.created).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
	const kind = t.kind
		? `<span class="kind${t.kind.startsWith("BUILD") ? " build" : ""}">${esc(t.kind.split(" ")[0])}</span>`
		: "";
	const target = t.target
		? `<span class="target" title="this task targets ${esc(t.target.id)}">→ ${esc(t.target.id)}</span>`
		: "";
	const request = esc(
		t.request || "(no request section found — open the full text)",
	);
	const absPath = `${state.meta.root}/tasks/${t.file}`;
	return `<article class="task${t.done ? " done" : ""}" data-file="${esc(t.file)}">
		<div class="t-meta">
			${kind}
			${target}
			<span class="t-date">${esc(date)}</span>
		</div>
		<blockquote class="t-request">${request}</blockquote>
		<div class="t-actions">
			<button class="btn btn-small act-view" type="button">View full text</button>
			<button class="btn btn-small act-copy" type="button">Copy</button>
			<button class="btn btn-small act-path" type="button" title="${esc(absPath)}">Copy path</button>
			<span class="spacer"></span>
			<button class="btn btn-small act-done" type="button">${t.done ? "↺ Reopen" : "✓ Mark done"}</button>
			<button class="btn btn-small btn-danger act-del" type="button">Delete</button>
		</div>
		<pre class="t-full" hidden>${esc(t.content)}</pre>
	</article>`;
}

document.addEventListener("click", async (e) => {
	const viewBtn = e.target.closest(".act-view");
	if (viewBtn) {
		const task = viewBtn.closest(".task");
		const full = task.querySelector(".t-full");
		full.hidden = !full.hidden;
		task.classList.toggle("open-full", !full.hidden);
		viewBtn.textContent = full.hidden ? "View full text" : "Hide full text";
		return;
	}

	const copyBtn = e.target.closest(".act-copy");
	if (copyBtn)
		return copyText(
			copyBtn.closest(".task").querySelector(".t-full").textContent,
			copyBtn,
		);

	const pathBtn = e.target.closest(".act-path");
	if (pathBtn) return copyText(pathBtn.title, pathBtn);

	const doneBtn = e.target.closest(".act-done");
	if (doneBtn) {
		const file = doneBtn.closest(".task").dataset.file;
		const t = state.tasks.find((x) => x.file === file);
		try {
			await api(`/api/tasks/${encodeURIComponent(file)}/status`, {
				method: "POST",
				body: JSON.stringify({ done: !t.done }),
			});
			await refresh();
		} catch (err) {
			toast(err.message, true);
		}
		return;
	}

	const delBtn = e.target.closest(".act-del");
	if (delBtn) {
		const file = delBtn.closest(".task").dataset.file;
		if (state.deleteArmed !== file) {
			state.deleteArmed = file;
			delBtn.textContent = "Really delete?";
			delBtn.classList.add("confirm");
			setTimeout(() => {
				if (state.deleteArmed === file) {
					state.deleteArmed = null;
					delBtn.textContent = "Delete";
					delBtn.classList.remove("confirm");
				}
			}, 3500);
			return;
		}
		state.deleteArmed = null;
		try {
			await api(`/api/tasks/${encodeURIComponent(file)}`, { method: "DELETE" });
			await refresh();
			toast("Task deleted");
		} catch (err) {
			toast(err.message, true);
		}
	}
});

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
