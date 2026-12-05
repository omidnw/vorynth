import type { DocsSection } from "../types.js";

/**
 * Gaming (v1.8.4) — the bundled System Plugin: follow Steam games, read their
 * official release/patch notes offline, and control the bounded local cache.
 */
export const gamingSection: DocsSection = {
	id: "gaming",
	title: "Gaming",
	summary:
		"Search the Steam Store by name, AppID or URL, follow games, read cached official patch notes, and generate a cited AI Brief, Summary or Compare — with a dedicated Gaming history.",
	icon: "sports_esports",
	pageRoute: "/gaming",
	blocks: [
		{
			type: "paragraph",
			text: "Gaming is a bundled System Plugin: it ships on, lives in Settings like any other preference, and needs no account, API key, or Developer Mode. Follow a game once and Vorynth keeps its official Steam announcements in a small local cache, so you can read what changed without opening the store page. When a model is configured, the patch reader can also generate a cited Brief, Summary or Compare on demand — never automatically.",
		},
		{
			type: "flow",
			title: "How the page is arranged",
			steps: [
				{ icon: "storefront", label: "Search the Steam Store" },
				{ icon: "view_list", label: "Pick a game in Following" },
				{ icon: "campaign", label: "Read Patch Notes" },
				{
					icon: "auto_awesome",
					label: "Generate a cited Brief/Summary/Compare",
				},
				{ icon: "history", label: "Reopen from Gaming history" },
			],
		},
		{
			type: "features",
			items: [
				{
					icon: "storefront",
					label: "Steam Store Search",
					text: "The Steam Store search is the page's primary entry point and is always available, whether local Steam is on or off. Search by game name, AppID, or a Steam store URL; while idle it offers two example titles and reminds you that a URL or AppID works too. Results are parsed from Valve's public store page, labelled with their source, deduplicated by AppID, and kept compact in a bounded, scrollable list. Nothing is searched or followed automatically — Follow is a separate click and works for games you have not installed.",
				},
				{
					icon: "pin",
					label: "Add by AppID",
					text: "Every game has a stable numeric Steam AppID (e.g. 730 for Counter-Strike 2). Paste an AppID or a Steam store link into the same search box to follow it directly — the explicit fallback when a title lookup is ambiguous. The honest 'Steam app <id>' label remains when no store metadata is available.",
				},
				{
					icon: "view_list",
					label: "Following and selection",
					text: "Following is a card grid above the Patch Notes reader. A search filters the followed games by title or AppID; the first 10 matching cards are shown, and Load More reveals the rest. Selecting a card makes it the current reading target and shows its notes below. Each card keeps the game's artwork, title, AppID, publisher, note count, and only the badges that are verified.",
				},
				{
					icon: "campaign",
					label: "Patch Notes reading panel",
					text: "Patch Notes is the primary, roomy panel below the Following cards. It shows the selected game's official notes with All / Patch notes / Announcements / Other coverage filters, the last refresh time, and a link to each original Steam post. With no game selected it invites you to choose one or find a game; with no cached notes it offers a working Refresh action.",
				},
				{
					icon: "auto_awesome",
					label: "Cited AI Brief, Summary & Compare",
					text: "In the patch reader, Brief, Summary and Compare are explicit actions — nothing is generated automatically. Brief is the short gamer-first version; Summary is the detailed structured read; Compare is the latest patch against an earlier baseline (the previous cached patch by default, or an earlier one you select). Repeated identical requests reopen the same stored result instead of spending tokens again. Every result is labelled AI-generated and may be wrong, and every button is disabled when no AI model is configured.",
				},
				{
					icon: "link",
					label: "Evidence and truthfulness",
					text: "Every claim carries inline [N] links to the exact cached patch note or original Steam post, with the patch title and date. The engine validates each citation against the sanitized snapshots it supplied and drops invented citations or values. Documented facts, inference and possible design intent are labelled separately. Before/after values are quoted from the notes, units are kept, and deltas are calculated from those sourced numbers; a missing earlier value is shown explicitly rather than guessed. Vorynth never invents a version, date, source or baseline. Clicking a citation opens the correct cached patch note and highlights the exact verified passage (a safe rendered mark, scrolled into view and focused); if the note was edited, is missing, or the passage is ambiguous, the reader explains why and links to the original source/archived excerpt instead of highlighting unrelated content.",
				},
				{
					icon: "history",
					label: "Gaming history",
					text: "The Gaming overflow menu (⋮) opens a dedicated Gaming history. It stores only Gaming patch-intelligence records — never News or Archive history — and filters by game, provider and type. Reopening a record shows the cited Brief, Summary or Compare with the exact source snapshots and comparison baseline used at generation time.",
				},
				{
					icon: "lock",
					label: "Private AI processing",
					text: "Generation requires the trusted desktop capability. Only the sanitized cached notes needed for the request are sent to the already-configured AI provider — never Steam keys, account details, News articles, Archive items or unrelated records. No AI call runs on page load or on a timer; the actions are click-only, and identical requests are cached and coalesced by game, input versions, type and language.",
				},
				{
					icon: "campaign",
					label: "Release, patch and update notes",
					text: "Notes come from Steam's official app announcement feeds. A note is labelled Patch notes only when Steam's own event carries the 'patchnotes' tag; other official posts are Announcements, and anything else is Other coverage. Vorynth never guesses a version or invents a change.",
				},
				{
					icon: "filter_alt",
					label: "Filters",
					text: "Filter the selected game's notes by All, Patch notes, Announcements, or Other coverage. Every note keeps its original publish date, author/feed credit, and a link to the original Steam post.",
				},
				{
					icon: "computer",
					label: "Local Steam mode (optional)",
					text: "If Steam is installed on this device, Settings offers 'Use Steam on this device'. Before you opt in, only Steam's presence is checked. After opt-in, Vorynth reads only known Steam metadata files — libraryfolders.vdf and appmanifest_*.acf to list your installed games across every library, plus config/loginusers.vdf only to detect the last-used account's SteamID64 and persona name for the optional account-library lookup. It never asks for, reads, or controls your Steam login; signing in (if needed) happens inside Steam. Disconnecting returns to Public mode explicitly and keeps every followed game and cached note. These local reads and consent/import actions are authorized only by the Vorynth desktop shell; other pages or LAN clients are refused even when the engine's network mode is enabled.",
				},
				{
					icon: "folder_open",
					label: "My Library import",
					text: "My Library is a separate, collapsed-by-default library tool — it never replaces the Store search. Expanding it shows three rows at first, searches the entire installed list before limiting, and preserves checkbox selection across searches. Nothing is imported until you select games and press Import. Artwork is not downloaded on import; each followed game offers an explicit, bounded Fetch artwork action that only uses Steam's CDN.",
				},
				{
					icon: "manage_search",
					label: "Account library search",
					text: "The optional GetOwnedGames lookup no longer asks you to type a SteamID64: Vorynth reads the last-used account on this device (id and persona name only) and shows it as Steam account. Valve requires a personal Web API key for this lookup, so the first use is a one-step activation — open Valve's key page, paste the key once, and keep the optional 'Remember this key on this device' ticked. After that, Load my library is one click. The key is stored only in the desktop webview on this device, never in the engine database or settings API and never logged, and Forget saved key removes it. Manual SteamID64 and key entry stays available under Advanced for a different account. A successful list is cached in the engine by SteamID64, so the next visit shows it immediately — no key and no request; Refresh library fetches it again, and Clear library data removes the cache. My Library then also searches games visible in the account's library that are not installed; those rows are labelled In Steam Library — membership, never a purchase.",
				},
				{
					icon: "image",
					label: "Artwork",
					text: "Artwork for a followed game is cached in the bounded local cache and shown in Following and the Patch Notes reader. Imported local games start with no artwork and make no network request; Fetch artwork is the explicit opt-in and accepts no caller-supplied URL — the engine only uses its fixed Steam-CDN images. Cached local artwork is served only to the authorized desktop, so a browser or LAN client cannot read it.",
				},
				{
					icon: "tips_and_updates",
					label: "Steam setup recommendation",
					text: "While local Steam is off, the My Library slot above Following shows a compact recommendation. Its button opens Settings → Gaming and moves keyboard focus to the local Steam card with a visible focus ring. The recommendation is not shown in a browser or outside the desktop shell, does not appear while status is still loading, and disappears once local mode is enabled. It does not start setup or fetch anything on its own.",
				},
				{
					icon: "tune",
					label: "Following and badges",
					text: "Following is the navigation list, separate from Store Search and My Library. Installed, Following, and In Steam Library are independent badges shown only when verified: installed comes from the local scan, Following from your follows, and In Steam Library from the optional account library lookup. They can appear together. Enabling Local Library alone makes no background Store/Wikidata requests; Store Search is always an explicit action.",
				},
				{
					icon: "open_in_new",
					label: "External links",
					text: "Bare URLs in patch notes are clickable, but a click never leaves Vorynth immediately: a themed dialog asks first, shows the exact address, and states whether it is a verified Steam (Valve) domain or a miscellaneous external source. Only Open in browser actually launches the system browser. The same guard covers the note title, Read on Steam, and the image preview's source link. When a Steam client is detected, a verified Steam link also gets an Open in Steam action marked Recommended, next to Open in browser, which opens the page in Steam's own browser (steam://openurl). If Steam cannot be launched, the dialog says so and the browser action stays available. Steam news links with query parameters (for example store.steampowered.com/news/app/…/view/…?l=english) are recognized as Steam by host, not by a fixed URL shape.",
				},
				{
					icon: "open_in_new",
					label: "Open games in Steam",
					text: "When a Steam client is detected on this device, each followed game's store action opens Steam itself at that game's store page through a strict steam:// link — a click-only action that never runs until you press it. When Steam is not installed (or outside the desktop app), the same action stays an ordinary external link to the Steam store page, so there is never a button that silently does nothing. Results and empty states in Store Search follow the same rule: Open Steam Store launches the client when it is available and links to Valve's public search otherwise.",
				},
				{
					icon: "photo_library",
					label: "Patch-note images",
					text: "Images embedded in a patch note are shown inline at the position where they appeared, not dumped at the end. They load lazily from Steam's CDN (fastly) only as they enter the viewport, with a placeholder while loading and broken images hidden. Clicking an image opens a Vorynth preview modal — never a raw browser tab — with the full image, the game and patch-note title, and a link to the original post. Saving is opt-in: press Save to Vorynth for one image, or enable 'Save patch-note images automatically' in Settings → Gaming. The first time, a small suggestion explains this; 'Don't show me this again' hides it until you use 'Show image tips again' in Settings.",
				},
				{
					icon: "collections_bookmark",
					label: "Saved images",
					text: "Saved images are your own data, kept apart from the note cache. The Gaming overflow menu opens a dedicated Saved images view: each card shows the game, the patch-note title and when it was saved, with Open the patch note jumping back to that note in the reader (the image preview opens there) and Remove deleting the local copy. Clear cache never deletes saved images; only removing them does. Images are downloaded through the engine from Steam's CDN and served only to the trusted desktop.",
				},
				{
					icon: "cloud_off",
					label: "Offline reading",
					text: "Cached note text is sanitized plain text, so it renders the same on every launch and works with no connection. Steam's own formatting is converted rather than shown: section headers (MAPS, MISC) stand alone, and each list item becomes one clean bullet — no leftover [/*] or [/p] markers. Saved images are stored locally and read offline; unsaved images come from Steam's CDN and are hidden when it is unreachable, leaving the sanitized text readable. When a refresh fails, the page keeps showing the cached notes and tells you the refresh did not succeed.",
				},
				{
					icon: "refresh",
					label: "Refresh",
					text: "Refresh talks to Steam with spacing between requests and backs off after failures. Automatic refresh runs in the background only while the plugin is on; the Refresh button always works on demand.",
				},
				{
					icon: "database",
					label: "Bounded cache",
					text: "Notes are kept for a limited number of days and per game; artwork is capped by file count and total size, refreshed periodically, and evicted oldest-first. Settings → Gaming shows the exact footprint.",
				},
				{
					icon: "delete",
					label: "Clear cache",
					text: "Clearing removes cached notes and artwork but keeps your followed games. It is explicit — turning Gaming off does not delete anything.",
				},
				{
					icon: "toggle_on",
					label: "On/off in Settings",
					text: "Settings → General → Gaming switches the plugin. Off hides the Gaming page and sidebar entry, stops its background requests, and keeps cached data until you clear it. Back on restores everything exactly as it was.",
				},
			],
		},
		{
			type: "paragraph",
			text: "About the data: Store Search results come from Valve's public Steam Store page, labelled Steam Store; an AppID fallback is labelled as such. The optional account library lookup uses Valve's documented GetOwnedGames and proves only that a game appears in the account's visible game list — not a purchase. Patch notes and artwork are attributed to Steam (Valve Corporation) and the respective publishers. Wikidata is not presented as a Steam Store result. The local cache is for your own reading on this device — it is never bundled, committed, or redistributed. Vorynth is not affiliated with or endorsed by Valve.",
		},
		{
			type: "paragraph",
			text: "Limits in this release: Vorynth does not offer a Steam account sign-in. Valve publishes no supported QR-login API for third-party apps, and the client-protocol tokens available to unofficial libraries are broader than read-only; Vorynth will not ask for a password or Steam Guard code, read tokens from the Steam client, or present a Connect flow it cannot support safely. Local mode reads installed-game metadata only for its local scan; the separate optional account lookup lists games visible in the Steam library and says 'In Steam Library', never 'owned' or 'purchased'. Genre and ownership filters are not offered because that metadata is not trustworthy from local manifests. Prices are not shown: no permitted price provider is configured, and Vorynth does not scrape or invent prices.",
		},
		{
			type: "bullets",
			items: [
				"Store Search is the top of the page in every state; Following is navigation and Patch Notes is the primary reading panel, while My Library is a separate compact import tool.",
				"Brief, Summary and Compare are explicit click-only actions; no AI call runs on mount, on a timer, or on a local import.",
				"AI results cite the exact cached notes/sections or original Steam posts; citations and before/after values are validated server-side against the sanitized snapshots, and a missing baseline is never guessed.",
				"Gaming history is a dedicated store (opened from the Gaming overflow menu) — it never mixes with News, Archive or FTS history.",
				"Citation clicks stay inside the reader: they select the correct game/patch, highlight the exact verified passage after the reader mounts, focus it for keyboard/screen-reader users, support repeated clicks, and respect RTL and reduced motion. The URL carries only trusted ids; the stored record supplies the verified anchor.",
				"Only the sanitized cached notes required for the request reach the configured AI provider; Steam keys, account data and unrelated records are never sent.",
				"Turn Gaming off and the page and its sidebar entry disappear immediately — no restart.",
				"Disabled means no periodic requests; the cache stays until you press Clear cache.",
				"No API key is required for Store Search or notes. The optional account library lookup uses the detected local Steam account and a Steam Web API key that you paste once; if you allow it, the key is remembered only in the desktop app on this device, never in the engine database or settings API.",
				"Local Steam mode reads libraryfolders.vdf and appmanifest_*.acf after an explicit opt-in, plus config/loginusers.vdf only for the optional lookup's account id and persona name. Enabling it alone makes no public background calls.",
				"Imported games keep their notes and artwork; local search/import never touch the network, and Fetch artwork is the only explicit, bounded Steam-CDN request for a game without cached art. Cached local artwork is served to the authorized desktop only.",
				"Patch-note images are lazy-loaded from Steam's CDN and rendered inline; nothing is downloaded or saved automatically unless you save one or enable auto-save. Saved images are bounded, stored under the app's data folder, served only to the trusted desktop, and never removed by Clear cache.",
				"Every note links to its original Steam post; the game card links to its store page.",
				"Leaving the app is never immediate: any note link (bare URL, title, Read on Steam, or an image's source) opens a confirmation dialog first — with the exact address and a Verified Steam / Miscellaneous source label — and only Open in browser launches the system browser.",
				"Store Search is an explicit online query; a failure shows a labeled fallback and, in the desktop app, a real Open Steam Store action.",
			],
		},
	],
};
