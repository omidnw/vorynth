import type { DocsSection } from "../types.js";

/** Settings — engine, mode, provider, retention, and data ownership. */
export const settingsSection: DocsSection = {
	id: "settings",
	title: "Settings",
	summary: "Engine status, mode, provider, retention, and data ownership.",
	icon: "settings",
	pageRoute: "/settings",
	blocks: [
		{
			type: "paragraph",
			text: "Settings is where Vorynth's behavior is configured: which mode it runs in, which LLM provider powers the intelligence, how long data is kept, and what you own and control. The settings are grouped into categories — General, Intelligence, Data & Health, Sources, and Plugins — with a category rail on the left (chips on narrow screens). Each main title in the rail expands to its sub-sections — for example Intelligence shows Intelligence Provider, Usage, Summary original language, Regenerate insights and Translate stories — and clicking one jumps straight to that card. The search box filters the groups by name or keyword. Its Enter behavior is one shared setting for Settings and Profile: “Follow results” (default) pins the search under the header, shows the current match position and cycles through the matched cards on each Enter; “Jump to first match” scrolls once to the first matched card and leaves the search where it is. Every option remains visible; nothing is hidden behind tabs. The page uses the full window width and adapts as it grows. It always stays two columns when the rail is used — the navigation rail and one content column — and switches to chips above a single content column on narrow windows; the cards never split into extra columns. Each page's menu style is yours to choose (sidebar, action-button chips, or automatic), and on narrow/button layouts the chips stay pinned flush against the header while you scroll — inside a raised panel with padding all around (no empty band above it). Hovering (or focusing) a section for 1.5 seconds opens a floating popover — separated from the button row — with a titled list of its sub-sections; moving to another section swaps the list in place, and clicking any entry jumps to its card and closes it. The tip can be dismissed with “Don't show this again” and restored from the Section menu settings.",
		},
		{
			type: "flow",
			title: "From install to intelligence",
			steps: [
				{ icon: "memory", label: "Engine status" },
				{ icon: "rss_feed", label: "Choose mode" },
				{ icon: "psychology", label: "Add provider" },
				{ icon: "auto_awesome", label: "Generate" },
			],
		},
		{
			type: "features",
			items: [
				{
					icon: "memory",
					label: "Engine Status",
					text: "Version, how many of your sources are enabled, the total article count, and the current mode — a quick health check of the running engine.",
				},
				{
					icon: "psychology",
					label: "Mode — News / Intelligence",
					text: "News mode needs no LLM: stories are ranked by freshness and source reliability. Intelligence mode adds the triad (Why It Matters / Impact / Takeaway) via your provider. Switch any time — both work with the same sources.",
				},
				{
					icon: "rocket_launch",
					label: "Welcome & Setup",
					text: "The welcome screen shows the first time Vorynth starts — it introduces the app and lets you add AI. Skip it any time: defaults apply (News mode, no AI provider) and the app opens. Settings is its home: the 'Show the welcome screen when Vorynth starts' toggle skips or re-enables it, and 'Open the welcome screen' re-runs the flow whenever you like.",
				},
				{
					icon: "psychology",
					label: "Intelligence Provider",
					text: "Optional. Gemini, OpenAI, Anthropic, Ollama, or OpenCode. Add a key (or base URL for Ollama), save, and Test Connection verifies it. Keys are encrypted at rest (AES-256-GCM, machine-bound) and never leave your machine except to the provider's own API. OpenAI can point at any OpenAI-compatible endpoint — leave the Base URL empty to use the official API. Ollama has two modes: Local (your own server, no key) and Cloud (Ollama's hosted models, with an API key from ollama.com/settings/keys). Every saved provider can be edited later (pencil icon): the API key is kept when you leave the field empty. Browse models fetches the provider's own catalog and shows each id with its tags, whether it generates text, context/output limits and a deprecation mark; picking one fills the model field, and any id can still be typed by hand if the live list is unavailable. Each saved provider also has a Test button that checks it without making it the active provider.",
				},
				{
					icon: "hub",
					label: "OpenCode Zen / Go",
					text: "OpenCode serves its models through an OpenAI-compatible endpoint. Choose Zen (pay-as-you-go Console credits) or Go (subscription with a monthly allowance), paste a Console API key, then use Browse models for the live catalog. Reasoning effort — Default, Low, Medium, High, Extra high, Max — is sent only when you pick a value; Default leaves the model's own setting. For Go, the Usage panel shows the 5-hour, weekly and monthly allowance meters. Zen's free-tier models only run inside OpenCode; paid models and Go work in Vorynth.",
				},
				{
					icon: "data_usage",
					label: "Usage",
					text: "Request and token counts for the last 30 days, plus the rate-limit budget the engine runs under (5 requests/min by default) — so long jobs don't silently hit the ceiling. For an OpenCode Go provider it also shows the 5-hour, weekly and monthly allowance meters.",
				},
				{
					icon: "history_toggle_off",
					label: "Retention",
					text: "Auto-delete collected articles older than a chosen window, keeping the newest N days. Bookmarked articles are never deleted (a bookmark is ownership), and by default articles sitting in a collection are protected too.",
				},
				{
					icon: "delete",
					label: "Trash",
					text: "How long soft-deleted collections and history entries stay in the Trash before they're purged automatically — days, weeks, months, or years (default 7 days; 0 keeps everything until you empty the trash). Saved items are never auto-purged.",
				},
				{
					icon: "sync_problem",
					label: "Re-collect all sources",
					text: "Forces a full re-collect of every enabled source right now — useful after adding many sources or changing the mix.",
				},
				{
					icon: "auto_awesome",
					label: "Regenerate all insights",
					text: "Re-runs the AI analysis (intelligence triad / summaries) over the existing collection, refreshing titles and insights.",
				},
				{
					icon: "translate",
					label: "Translate stories",
					text: "Batch-translates every story's title AND body into your intelligence language — 5 stories per AI request — displayed with an Original/Translated toggle next to the title and next to the body in the reader.",
				},
				{
					icon: "health_and_safety",
					label: "Data health check",
					text: "A daily background job that quietly repairs your stored stories: it detects and re-extracts damaged bodies, fetches the full text of stories that only have a feed snippet, re-translates (or honestly clears) translations that went stale or look incomplete, and — when Intelligence mode is on — generates the missing AI analysis. It runs as a visible job in the tray, respects the LLM rate limit, and can be turned off (or run on demand with 'Run data check now').",
				},
				{
					icon: "palette",
					label: "Appearance",
					text: "Theme picker — Light and Dark, plus every theme a plugin ships (each shows its own icon, and plugin themes can carry a canvas background gradient or image). The system theme is only the initial default. UI language lives on the Profile page, and the language the AI answers in is separate — set both there. The Icons section has two independent families, each with a separate choice for Settings and for Profile: Section menu chooses, per page, whether the sections appear as a sidebar, action-button chips, or automatically (sidebar on wide windows, chips on narrow); the chips stay sticky under the header so you can always jump between sections. Sidebar icons (the category rail) and Content icons — where Main titles covers both section headings (General) and card headings (Gaming), and Sub-titles covers the icon-labelled rows inside those cards. Sidebar icons default to None; content icons default to Both. Each can be set to None, Main titles, Sub-titles, or Both, so the sidebar and the page body can show icons at either level independently. The rail is a fixed width and every main title starts collapsed; click a title to jump to its first card, or its arrow to reveal the sub-sections.",
				},
				{
					icon: "palette",
					label: "Custom themes",
					text: "Make Vorynth yours beyond the built-ins: export any theme (including Light/Dark — their live colors are captured) as a JSON file, hand it to ChatGPT with the ready 'Customize with AI' prompt, and import the AI's answer back — no coding. Imported themes live on this device, are listed under Custom themes with Edit / Export / Delete buttons, and behave exactly like any other theme.",
				},
				{
					icon: "text_fields",
					label: "Fonts & text size",
					text: "Pick the app's body font from the bundled offline families (search the list, or import your own .woff2 — it's kept on this device and works offline). Both font and text size start with one global choice. The size is shown and editable in pixels (the 16px body text becomes e.g. 17.6px) and stays within 85%–130%. Advanced mode reveals per-viewport sizes — Compact, Tablet, Desktop and Large — and changing one takes that band out of the global value; Use global returns it. Changing the global size immediately resizes every text token (including body copy) in every band still following global. The font's Advanced mode lists every bundled UI language so a language can use its own family and stop following the global font; the Default (Geist) entry always stays in the list. The Reset button restores the Geist pairing and every size default. Line heights scale with the text so nothing overlaps, and all controls wrap responsively.",
				},
				{
					icon: "view_list",
					label: "Source lists",
					text: "Hide adult lists by default. This only concerns community SOURCE LISTS flagged 18+ — they stay hidden from the Sources page until you reveal one. It never filters stories, insights, or search results, and nothing is ever deleted.",
				},
				{
					icon: "summarize",
					label: "Summary original language",
					text: "The Generate Brief summary is written in your AI output language; this picks the language of its ORIGINAL version — Auto uses the majority language of the stories in the summary, or pin one. The panel and the saved briefing show both with an Original/Translated toggle, and exports include both.",
				},
				{
					icon: "history",
					label: "History recording",
					text: "Choose what gets recorded into the History drawer: keyword searches are opt-in, Ask-AI and briefings are recorded by default.",
				},
				{
					icon: "photo_library",
					label: "Media",
					text: "Show the media download warning: before the first download Vorynth confirms the blog's privacy policy may restrict it. Turn it off to skip the warning; turning it back on restores it (the same switch the dialog's 'Don't show again' flips).",
				},
				{
					icon: "login",
					label: "Launch at login",
					text: "Starts Vorynth automatically when you sign in to your computer. The OS location is what your system calls it — Login Items on macOS, Startup apps on Windows, Startup Applications on Linux — and the toggle registers (or removes) the entry there.",
				},
				{
					icon: "visibility_off",
					label: "Start without a window",
					text: "Vorynth launches straight to the menu bar with no window — handy when it starts at login, so nothing pops up to interrupt you. The window is created invisible (no flash); click the tray icon or the Dock icon to open it. Takes effect on the next start.",
				},
				{
					icon: "minimize",
					label: "Run in background",
					text: "When on, closing the window hides Vorynth to the system tray instead of quitting: it leaves the Dock entirely (no dead icon to click), the menu bar icon stays available to bring the window back, the engine keeps collecting, and Quit from the tray fully exits.",
				},
				{
					icon: "developer_mode",
					label: "Advanced",
					text: "'Show advanced features' reveals the Plugins page and the Developer section. Most people never need it: connectors for your sources resolve automatically behind the scenes. Turn it on only if you want to see and manage the machinery yourself — and if you only wanted the Developer section, a separate 'Show the Plugins page' toggle keeps plugin machinery hidden.",
				},
				{
					icon: "dns",
					label: "Developer",
					text: "For technical users building against the local engine. Shows the Backend URL (the engine API) and the Frontend URL (this app's origin), and controls who may call the engine: Local only (127.0.0.1 — the default), Allow all (0.0.0.0 — reachable from every device on the network, CORS open to any origin), or Custom IPs (a comma-separated list, e.g. 192.168.9.160,10.0.0.5, allowed alongside 127.0.0.1). CORS and IP rules apply immediately; the listening address applies on the next start. Vorynth has no login — opening it to your network lets anyone on that network read and control your data; only enable this on a trusted network.",
				},
				{
					icon: "label",
					label: "Header icon labels",
					text: "Show text next to the History, theme, and notification icons in the top bar (on by default). Turn it off in Appearance for a compact header — the icons alone remain.",
				},
				{
					icon: "navigation",
					label: "Navigation",
					text: "Where the Archive sub-pages (Items, Collections, Bookmarks, Search, Trash) live: an expandable sidebar menu under Archive (the default), or the tab row inside the Archive page itself.",
				},
				{
					icon: "system_update",
					label: "Updates",
					text: "Vorynth checks the official GitHub releases for a newer version and updates itself: it downloads the signed installer, verifies it, installs it in a separate process, and relaunches — you never touch the installer file. A new version announces itself with a banner on boot and every few hours; 'Check for updates' here runs it on demand. Your data and settings carry over untouched. Automatic updates need the installed app — a development build can check but can't replace itself.",
				},
				{
					icon: "notifications",
					label: "Notifications",
					text: "A bell in the top bar collects what's worth knowing: background jobs finishing (collect, generate, translate, …) and new versions being available. Click a notification to mark it read, 'Mark all read' clears the badge, and Clear empties the list. Turn it off here entirely, or mirror events to your operating system's notification center — macOS asks for permission the first time.",
				},
				{
					icon: "data_usage",
					label: "Storage & Usage",
					text: "What Vorynth holds on your disk, split into its libraries — the database (stories and everything), the media library, backups, and plugins — each with its size, plus the engine's live RAM, CPU, and uptime. Stories and media can be cleared here behind a confirmation: bookmarked stories and stories in collections are always kept, and Auto-delete retention is the recommended way to slim the feed instead of wiping everything at once.",
				},
				{
					icon: "storage",
					label: "Data ownership",
					text: "Backup the whole database to a .vorynth-backup file, restore from one, or delete all data — your data stays on your machine, and you decide. Backup creation, listing, downloads (including previously saved snapshots), restore and delete-all require the Vorynth desktop app's trusted capability; other pages or LAN clients are refused.",
				},
			],
		},
		{
			type: "bullets",
			items: [
				"News mode must work with no API key — a provider is an enhancement, never a hard dependency.",
				"Language now lives on the Profile page; Settings links there so nothing is lost.",
				"Re-collect, regenerate, and translate run as background jobs — the page shows their progress and disables the button while busy.",
			],
		},
	],
};
