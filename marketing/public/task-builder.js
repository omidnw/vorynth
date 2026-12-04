/* Meridian Studio — shared task-builder.
   Used by studio.html (✱ Ask the AI — the AI picks a template) and
   templates.html (marketplace — the user already picked a template).
   Single source for the template gallery metadata. */

const TaskBuilder = (() => {
	const GALLERY = [
		{
			id: "technical-map",
			family: "Technical systems map",
			category: "System",
			motion: "orthogonal routes propagate through a central engine",
			layout: "sources, a three-layer processing core, and named outputs",
			good: "architecture, platform flows, and technical explainers",
			example: "Signals enter, logic shapes them, outcomes move work forward",
		},
		{
			id: "object-metaphor",
			family: "Object metaphor",
			category: "Story",
			motion: "workbench parts assemble with physical weight",
			layout: "an everyday workbench translated into visible information jobs",
			good: "making an abstract product or process memorable",
			example: "A workbench with surface, tools, and storage",
		},
		{
			id: "constellation",
			family: "Sci-fi constellation",
			category: "System",
			motion: "routes draw while a targeting reticle discovers nodes",
			layout: "a coordinate grid with free spatial nodes and discovered paths",
			good: "research, future planning, ecosystems, and exploration",
			example: "Signal, route, and horizon around mission control",
		},
		{
			id: "field-guide",
			family: "Editorial field guide",
			category: "Guide",
			motion: "indexed rows reveal like a scanned publication",
			layout:
				"a readable three-row field guide with index, meaning, and takeaway",
			good: "teaching a concept, tool set, or practical checklist",
			example: "A compact guide to making an idea understandable",
		},
		{
			id: "signal-compare",
			family: "High-tech signal dashboard",
			category: "Data",
			motion: "status rows lock on",
			layout:
				"dark technical comparison: each row explains a layer and its job",
			good: "high-tech systems, roles, or layers that need contrast",
			example: "Core, context, and action working together",
		},
		{
			id: "decision-paths",
			category: "Transformation",
			motion: "three options rise into place",
			layout: "three original paths with inputs, trade-offs, and outcomes",
			good: "choosing between approaches or explaining a decision",
			example: "Direct, looped, and networked ways to move work forward",
		},
		{
			id: "learning-ladder",
			category: "Process",
			motion: "rungs build upward",
			layout: "a vertical ladder with three named levels",
			good: "learning paths, maturity models, or staged adoption",
			example: "Foundations, practice, and fluency",
		},
		{
			id: "digest",
			category: "Story",
			motion: "three-act reveal",
			layout:
				"full story: feeling → how it works → result (product screenshot)",
			good: "a flagship product story",
			example: "From a noisy morning to one clear daily brief",
		},
		{
			id: "circuit-hub",
			category: "System",
			motion: "lines draw outward",
			layout: "center badge, circuit lines draw out to static cards",
			good: "one hub with many connected parts",
			example: "A platform connecting teams, tools, or channels",
		},
		{
			id: "orbit",
			family: "Spatial orbit atlas",
			category: "System",
			motion: "continuous orbital tracks with fixed end holds",
			layout: "concentric spatial tracks around a calm center",
			good: "things revolving around one core idea",
			example: "A weekly operating system with focus, momentum, and rest",
		},
		{
			id: "ticker",
			category: "Transformation",
			motion: "ribbon to reveal",
			layout: "sliding word ribbon stops; one gold card pops",
			good: "a flood-to-calm transformation",
			example: "Too many inputs becoming one useful update",
		},
		{
			id: "slider",
			category: "Process",
			motion: "guided slide sequence",
			layout: "three slides cross a stage, with progress bar + dots",
			good: "a short 3-step journey",
			example: "Plan, build, and launch",
		},
		{
			id: "living-poster",
			family: "Quiet static poster",
			category: "Announcement",
			motion: "micro-movement only",
			layout: "one fixed Swiss-style composition with quiet ambient detail",
			good: "a calm feature or launch announcement",
			example: "A new way to run projects",
		},
		{
			id: "stack-flow",
			category: "System",
			motion: "lane-by-lane build",
			layout: "lanes: label chip → line → cards",
			good: "layers, architecture, or an ordered map",
			example: "Interface, services, and data in one product",
		},
		{
			id: "before-after",
			category: "Transformation",
			motion: "drawn comparison",
			layout: "two scenes joined by a drawn arrow",
			good: "a clear before/after change",
			example: "Scattered work becoming a sequenced plan",
		},
		{
			id: "numbers",
			category: "Data",
			motion: "count-in cards",
			layout: "three stat cards with tally ticks",
			good: "a few defensible numbers",
			example: "Three adoption, time, or outcome facts",
		},
		{
			id: "roadmap",
			family: "Timeline terrain",
			category: "Process",
			motion: "a marker travels a winding landscape route",
			layout: "a continuous terrain path with alternating milestone flags",
			good: "a journey with about four milestones",
			example: "Idea, prototype, beta, launch",
		},
		{
			id: "checklist",
			category: "Guide",
			motion: "one-by-one checks",
			layout: "five rows check off one by one",
			good: "a setup guide or repeatable list",
			example: "Five steps for a calm first week",
		},
	];
	const RAW_SHELLS = [
		"example",
		"raw-circuit",
		"raw-stack",
		"raw-slider",
		"raw-checklist",
	];

	const esc = (s) =>
		String(s ?? "")
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;");

	/* ---------- shared blocks ---------- */

	const contextBlock = (root) => `# Meridian Studio — task

## 1. Context
Project root: \`${root}/\`

Everything below is relative to that folder. The animation skill lives inside it at
\`.zcode/skills/animated-infographic/SKILL.md\` (plus \`references/design-system.md\` and \`scripts/\` in the same folder) — read it first; it documents the design system, the capture pipeline, and the conventions this project has settled on.`;

	const howToBlock = (root) => {
		const q = (p) => `"${p}"`;
		return `## How to build / edit / delete / render
- **Create:** from the template gallery above (copy an existing template or a raw shell).
- **Edit text:** change fields in \`infographics/<id>/content.json\`. Structural or timing changes go in \`infographics/<id>/template.html\`.
- **Delete:** remove \`infographics/<id>/\` (folder incl. dist) — or the studio's Delete button.
- **Duplicate:** \`cp -r\` as above (or the studio's Duplicate button).
- **Render:** \`cd ${q(root)} && node cli.mjs render <id>\` or the studio's Generate button (background job, ~3 min). Outputs land in \`infographics/<id>/dist/\` as \`<id>-loop.gif\`, \`<id>-loop.mp4\`, \`poster.png\`.
- **Verify:** run the skill's probe + pixel checks before declaring done; the studio preview shows the live animation.`;
	};

	const prefsBlock =
		() => `## Preferences this project has landed on — your call
These are the defaults the team chose. You know what people like, so treat them as starting points, not laws: if a better idea serves the user's goal, go with it — and say what you changed and why.

- **Real content only (the one hard rule):** if a product scene is shown, use the REAL screenshot in \`assets/\` — never fabricate story titles, citations, metrics, or dates in a mock UI. Honesty is not negotiable.
- **Human-first story:** everyday language, information-overload → clarity; avoid engineer/LLM jargon unless it genuinely serves the audience.
- **Pacing:** each act holds 3–5s depending on how much there is to read (the loop is 15s).
- **Design:** the light sketchbook system in the skill's \`references/design-system.md\` — adapt it if the topic calls for something else.`;

	const buildFromBlock = () => `How to build from a template:
- **Copy it:** \`cp -r infographics/<template-id> infographics/<new-id>\`, then edit \`infographics/<new-id>/content.json\` (set \`id\` + \`name\` + every text field). The studio's Duplicate button does the same.
- **Fill the words** from the user's request — honest, human-first, no fabricated metrics or mock screenshots.
- **You may change the layout too:** positions, the center logo, structure, card counts, timing — edit \`template.html\` when the story calls for it. Keep the contract: every animated element has \`data-anim\` + its own \`@keyframes\` on the one global 15s timeline (1% = 0.15s), and every stroke-draw keyframe repeats its final \`stroke-dashoffset\` at all later stops.
- **Real assets** (logo / screenshot) go into \`infographics/<new-id>/assets/\`.`;

	/* ---------- task variants ---------- */

	/** Ask-the-AI (studio): the receiving AI picks the template. */
	const buildTask = ({ root, list, selectedId, prompt }) => {
		const others = list
			.filter((i) => i.id !== selectedId)
			.map((i) => i.id)
			.join(", ");
		const selected = list.find((i) => i.id === selectedId);
		const files = selected?.files || [];
		const selectedInfo = selected
			? `The user is working on **${selected.name}** (\`${selected.id}\`) at
\`${root}/infographics/${selected.id}/\`:
- \`template.html\` — the animation (pure HTML/CSS + \`{{TOKENS}}\`): structure & timing (one global 15s timeline, 1% = 0.15s)
- \`content.json\` — ALL the text (headlines, subs, notes, steps, brand)
- \`assets/\` — the real screenshot + logo
- \`dist/\` — rendered GIF / MP4 / poster${files.length ? ` (currently rendered: ${files.map((f) => f.name).join(", ")})` : " (not rendered yet)"}`
			: "No infographic is selected — the structure below still applies to any \`infographics/<id>/\` folder.";
		const othersLine = others ? `\n\nOther infographics: \`${others}\`.` : "";
		const galleryTable = GALLERY.map(
			(g) => `| \`${g.id}\` | ${g.category} | ${g.layout} | ${g.good} |`,
		).join("\n");

		return `${contextBlock(root)}

## 2. The user's request
${prompt}

## 3. What the user is working on
${selectedInfo}${othersLine}

## 4. Template gallery — pick ONE (your judgment)
For anything new, choose the layout that best serves the request — say which you picked and why.

| id | category | layout | good for |
| --- | --- | --- | --- |
${galleryTable}

Raw blank shells (for topics none of the above fit — placeholder text, ready to fill): ${RAW_SHELLS.map((r) => `\`${r}\``).join(", ")}.

${buildFromBlock()}

${howToBlock(root)}

${prefsBlock()}

## What to do
${classify(prompt)}

Confirm the plan with the user if anything is ambiguous, then implement, render, and verify per the skill.`;
	};

	/** Marketplace (templates page): the template is already chosen. */
	const buildTemplateTask = ({ root, templateId, name, prompt }) => {
		const meta = GALLERY.find((g) => g.id === templateId);
		const isRaw = RAW_SHELLS.includes(templateId);
		const title = name || meta?.id || templateId;
		const chosen = meta
			? `The user chose the **${esc(title)}** layout (\`${templateId}\`) — ${meta.layout}. Category: ${meta.category}. Motion: ${meta.motion}. Good for: ${meta.good}. Example direction: ${meta.example}.`
			: isRaw
				? `The user chose the raw shell \`${templateId}\` — a blank starting point with placeholder text; every field needs real content.`
				: `The user chose the \`${templateId}\` template.`;

		return `${contextBlock(root)}

## 2. The user's request
${prompt}

## 3. Build from this template
${chosen}

${buildFromBlock()}

${howToBlock(root)}

${prefsBlock()}

## What to do
BUILD FROM TEMPLATE — copy \`${templateId}\` as \`infographics/<new-id>\`, fill \`content.json\` from the user's request, adjust the layout in \`template.html\` where the story calls for it (positions, center logo, structure, timing are all changeable), drop real assets if a product scene is involved, render, and verify per the skill.`;
	};

	function classify(prompt) {
		const p = prompt.toLowerCase();
		if (/\b(delete|remove|حذف)\b/.test(p))
			return "DELETE — identify which infographic(s), remove the folder (incl. dist). Confirm the id before deleting.";
		if (/\b(new|create|make|build|add|ساخت|ایجاد|جدید)\b/.test(p))
			return "CREATE — pick the best-matching template from the gallery (say which + why), copy it, fill content.json for the requested topic, adjust the layout in template.html where the story calls for it, drop real assets if a product scene is involved, render, and verify per the skill.";
		if (/\b(duplicate|copy)\b/.test(p) || /کپی/.test(p))
			return "DUPLICATE — duplicate the mentioned infographic, then rename and edit the copy as requested.";
		if (/\b(render|generate|خروجی|رندر)\b/.test(p))
			return "RENDER — run the pipeline for the requested infographic and report the output files and sizes.";
		return "EDIT or INVESTIGATE — read the request, locate the relevant infographic(s), change content.json (text) or template.html (structure/timing), re-render, and verify.";
	}

	return { GALLERY, RAW_SHELLS, buildTask, buildTemplateTask, classify };
})();

window.TaskBuilder = TaskBuilder;
