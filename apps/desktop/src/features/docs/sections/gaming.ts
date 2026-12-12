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
				{ icon: "history", label: "Reopen from Gaming → History" },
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
					text: "Following is a card grid above the Patch Notes reader. A search filters the followed games by title or AppID; the first 10 matching cards are shown, and Load More reveals the rest. A sort control orders the list by name (A→Z or Z→A), newest or oldest release, recently followed, note count, or publisher. A collapsible Filters panel narrows the same list by any cached Steam metadata: type, release window, developer, publisher, genre, feature, platform, price and language. Publisher stays a searchable list; Steam sometimes returns several publishers in one comma-separated value, so each comma part becomes its own option (2K, Aspyr (Mac), …). Text filters compare case-insensitively by substring, so picking 2K also finds 2K Games. The search box above the list matches title, AppID, publisher and developer as well. While a filter is active the list shows every match instead of just the first page. Games without cached details are named when a metadata filter hides them, and one click clears every filter. Every card has a star for Favorites: pinned games appear in the Favorites strip above the list (always reachable, regardless of the current search). Clicking a favorite adds it to the selection and selects it for reading; clicking it again removes it. Several favorites can be selected at once — the list then shows exactly those chosen games — and the selection is remembered across navigation and restarts until you clear it. The selection counts as an active filter, so Clear filters resets it along with the metadata filters. The separate Favorites only button stays a quick action that switches the list to all pinned games at once. Favorites are yours, stored locally by the engine and never derived from Steam. Selecting a card makes it the current reading target and shows its notes below. Each card keeps the game's artwork, title, AppID, publisher, note count, and only the badges that are verified. Titles that explicitly contain TEST / test server (or PTR) carry a Test badge, and titles containing Demo carry a Demo badge; these are name-derived labels and change no behavior.",
				},
				{
					icon: "restore",
					label: "Remembered choices",
					text: "Gaming remembers the choices you make: the selected game, the note-type filter, the Following sort, metadata filters, the selected favorite and the Favorites-only switch, and the My Library sort and filters. They are stored in your local settings (gaming.ui) and come back when you leave the page or restart the app. A clear action resets them — Clear filters in the Filters panel and Show all games write the defaults back. The search box is intentionally transient and starts empty each visit.",
				},
				{
					icon: "campaign",
					label: "Patch Notes reading panel",
					text: "Patch Notes is the primary, roomy panel below the Following cards. It shows the selected game's official notes with All / Patch notes / Announcements / Other coverage filters, the last refresh time, and a link to each original Steam post. With no game selected it invites you to choose one or find a game; with no cached notes it offers a working Refresh action.",
				},
				{
					icon: "auto_awesome",
					label: "Cited AI Brief, Summary & Compare",
					text: "In the patch reader, Brief, Summary and Compare are explicit actions — nothing is generated automatically. Brief and Summary use an explicit Covers selector — Newest note (any type, the default), Patch notes, Announcements or Other coverage — and the panel names the exact note title and date it will analyse, so nothing is ambiguous. The reading filter seeds the selector, and you can change it without changing the list. Brief (Newest note) analyses the newest cached note of any type, while the other options analyse the newest note of that type. Compare follows the same scope and gives you two pickers — First note and Compare against — so you choose both sides yourself; the defaults are the two newest notes, and both sides must be different. In Newest note scope you can compare different note types, and the panel says that is allowed but rarely meaningful; picking two notes of the same type gives a useful comparison. Each click starts a visible Gaming background job, so a slow provider never blocks the reader; the progress appears in the jobs tray and the panel, and the stored result opens when it finishes. The job names the real current step in parentheses — loading the cached notes, sending them to the AI, checking its answer against the notes, saving — so the reader sees what is actually happening rather than a decorative timer. When an identical request reuses the saved analysis, it says so and does not pretend to call the model. Repeated identical requests reopen the same stored result instead of spending tokens again. Every result is labelled AI-generated and may be wrong, and the buttons are disabled when no AI model is configured.",
				},
				{
					icon: "history",
					label: "History citations and Regenerate",
					text: "Clicking a citation inside Gaming History opens the Gaming page at that record's note, restores the analysis's Covers scope and compare sides, and highlights the exact cited passage — the stored record itself is shown in the AI panel, not just the note. Regenerate is available on the stored analysis and on any result in the AI panel: it re-runs the AI on the exact same notes and saves a new history entry, so the earlier result is never overwritten.",
				},
				{
					icon: "link",
					label: "Evidence and truthfulness",
					text: "Every claim carries inline [N] links to the exact cached patch note or original Steam post, with the patch title and date. The engine validates each citation against the sanitized snapshots it supplied and drops invented citations or values. Documented facts, inference and possible design intent are labelled separately. Before/after values are quoted from the notes, units are kept, and deltas are calculated from those sourced numbers; a missing earlier value is shown explicitly rather than guessed. Vorynth never invents a version, date, source or baseline. Clicking a citation opens the correct cached patch note and highlights the exact verified passage (a safe rendered mark, scrolled into view and focused); if the note was edited, is missing, or the passage is ambiguous, the reader explains why and links to the original source/archived excerpt instead of highlighting unrelated content.",
				},
				{
					icon: "history",
					label: "Gaming history",
					text: "Gaming now has its own submenu in the sidebar (Gaming, History, Saved images), and the top-bar History button also offers a Gaming tab whenever you are on a Gaming page. That tab lists only Gaming patch-intelligence records — never News or Archive history — and every row names the game, whether it is a Brief, Summary or Compare, and which note type it covered. The game filter accepts a game title, AppID, provider name, or a pasted Steam URL (the AppID is extracted), and its placeholder says so; the provider and type selectors narrow the list further. Reopening a record shows the cited analysis with the exact source snapshots and comparison baseline used at generation time.",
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
					text: "If Steam is installed on this device, Settings offers 'Use Steam on this device'. Before you opt in, only Steam's presence is checked. After opt-in, Vorynth reads only known Steam metadata files — libraryfolders.vdf and appmanifest_*.acf to list your installed games across every library, plus config/loginusers.vdf only to detect the last-used account's SteamID64 and persona name for the optional account-library lookup. It never asks for, reads, or controls your Steam login; signing in (if needed) happens inside Steam. With 'Refresh in the background' on, the quiet metadata pass still caches official Steam Store details (genres, release date) for sorting; turn that toggle off to stop all background requests. Disconnecting returns to Public mode explicitly and keeps every followed game and cached note. These local reads and consent/import actions are authorized only by the Vorynth desktop shell; other pages or LAN clients are refused even when the engine's network mode is enabled.",
				},
				{
					icon: "folder_open",
					label: "My Library import",
					text: "My Library is a separate, collapsed-by-default library tool — it never replaces the Store search. Expanding it shows the first three rows, searches the entire installed + Steam Library list before limiting, and preserves checkbox selection across searches. Every row has a checkbox, including account-library games — not just the Follow button. A sort control orders the list by name, release date (newest/oldest), installed-first or most played, and the same Filters panel (type, release window, developer, publisher, genre, feature, platform, price, language) uses cached Steam details. A tip explains that only three are visible and points at the prominent Show all button; Import selected imports installed games locally and follows Steam-library games through the store, while Import all applies to every not-yet-followed row in the current filter after one confirmation. Nothing is imported until you choose it. Artwork is not downloaded on import; each followed game offers an explicit, bounded Fetch artwork action that only uses Steam's CDN.",
				},
				{
					icon: "manage_search",
					label: "Account library search",
					text: "The optional GetOwnedGames lookup loads games visible in your Steam library that are not installed. Vorynth reads the last-used account on this device (id and persona name only) and shows it as Steam account. A tip above the card states plainly that loading the whole library needs a free personal Steam Web API key from Valve, and that requirement is shown in bold. The first use is a one-step activation — open Valve's key page, paste the key once, and keep the optional 'Remember this key on this device' ticked. After that, Load my library is one click. The key is stored only in the desktop webview on this device, never in the engine database or settings API and never logged, and Forget saved key removes it. Manual SteamID64 and key entry stays available under Advanced for a different account. A successful list is cached in the engine by SteamID64, so the next visit shows it immediately — no key and no request; Refresh library fetches it again, and Clear library data removes the cache. Those rows are labelled In Steam Library — membership, never a purchase.",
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
					text: "Images embedded in a patch note are shown inline at the position where they appeared, not dumped at the end. They load lazily from Steam's CDN (fastly) only as they enter the viewport, with a placeholder while loading; if one fails, the slot stays visible with a Reload action instead of silently disappearing. Clicking an image opens a Vorynth preview modal — never a raw browser tab — with the full image, the game and patch-note title, and a link to the original post. Saving is opt-in: press Save to Vorynth for one image, or enable 'Save patch-note images automatically' in Settings → Gaming. The first time, a small suggestion explains this; 'Don't show me this again' hides it until you use 'Show image tips again' in Settings.",
				},
				{
					icon: "collections_bookmark",
					label: "Saved images",
					text: "Saved images are your own data, kept apart from the note cache. The Gaming sidebar submenu opens a dedicated Saved images view: each card shows an attribution line under the image (game · patch note — source: Steam (Valve) · saved with Vorynth), the game, the patch-note title and when it was saved, with the thumbnail opening the same preview modal, Open the patch note jumping back to that note in the reader (the image preview opens there) and Remove deleting the local copy. The image preview repeats the same credit under the image, and its Download action saves a copy to your Downloads folder with that credit rendered into a footer band under the picture (game, patch note, Steam (Valve), and downloaded via Vorynth). Saved image cards offer the same Download action. While an image or a download is in progress, the UI shows the real byte size, what has been transferred and how much remains, with a progress bar; a failed load offers Reload. The preview is also a real image viewer: scroll or pinch to zoom (keeping the point under the cursor), drag to pan while zoomed, double-click to toggle, and use the zoom-in, zoom-out and fit controls or the +, − and 0 keys. Clear cache never deletes saved images; only removing them does. Images are downloaded through the engine from Steam's CDN and served only to the trusted desktop.",
				},
				{
					icon: "info",
					label: "Game details",
					text: "Below the reader header, Details opens Steam's public store view for the selected game: a hero image, store facts (type, release, developer, publisher, genres, features, platforms, controller support, achievements, age rating and DLC count), the base price, a prices-by-region table (Steam's public price in the US plus GB/DE/JP/BR/TR and any other region you add, with discounts, a Your region badge and a clear not-sold-in-this-region state), languages with full-audio markers, age ratings shown as board · country · age (e.g. USK · Germany · 12+), ratings and content notes, system requirements, screenshots, trailers, purchase options, support and legal notices, and the full description. The About this game text keeps its embedded media in place: Steam-hosted images, GIFs and silent looping clips appear between the paragraphs where Steam put them (loaded only when you expand the text), and clicking one opens the normal preview or trailer player with Download. Animated GIFs are saved unchanged so they keep animating; every other image keeps the Vorynth credit. Your region comes from Settings → Gaming → Price region (falling back to the system region until you choose one), and an info button beside the US base price explains both: US is Steam's base price and the table marks the region you picked. The artwork is fitted rather than cropped and opens the same preview as other media when clicked (Download included), and the small game image beside the Notes title does the same instead of cropping the picture. Every section title and fact is divided into a label and a value so the eye follows the hierarchy. Every field label carries a small ? button: hovering or focusing it explains what that field means (for example that recommendations are a count, not a percentage, or which country USK and DEJUS belong to). Trailers open in an in-app preview with Vorynth's own player, not the browser's native video UI: play/pause, a seek bar with buffering, time, volume and fullscreen (plus Space, K, M, F and arrow keys while the player is focused). Fullscreen expands only the player (video plus its controls) to fill the display — not the application window — and falls back to filling the webview if a platform refuses element fullscreen, so the button never dead-ends. Steam's modern HLS streams play natively, direct video files also offer Download, and adaptive-only trailers link to the store page instead of pretending to save a playlist as a video. Clicking a screenshot opens the Vorynth preview with its Download action (credit is rendered into the file); screenshots are not note images, so Save to Vorynth is not offered for them. The core details are one bounded Steam request; each regional price is a separate cached request that only runs while the panel is open. Missing fields are omitted rather than invented. A quiet background pass checks followed games every 30 seconds, refreshes games only when their 30-minute window is due, and fills one missing app-details cache entry at a time (followed first, then installed and Steam-library games), so sort and genre filters work for games you have not opened. It never appears as a jobs-tray entry.",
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
					icon: "cleaning_services",
					label: "Gaming data cleanup",
					text: "Settings → Gaming also offers housekeeping: Unfollow all games (with confirmation), Delete analysis history, Delete saved images, Delete loaded Steam library, and Delete all Gaming data — each confirmed first and permanent. Show Gaming tips again restores every tip you chose not to see, and the same dismissal/reset applies to the tips in the reader, My Library, sorting and Game details.",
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
			text: "Limits in this release: Vorynth does not offer a Steam account sign-in. Valve publishes no supported QR-login API for third-party apps, and the client-protocol tokens available to unofficial libraries are broader than read-only; Vorynth will not ask for a password or Steam Guard code, read tokens from the Steam client, or present a Connect flow it cannot support safely. Local mode reads installed-game metadata only for its local scan; the separate optional account lookup lists games visible in the Steam library and says 'In Steam Library', never 'owned' or 'purchased'. Genre details and prices come from Steam's public app-details endpoint only when you open Details; until then they are absent, and nothing is estimated. Local-mode imports are never enriched or sorted by genre automatically.",
		},
		{
			type: "bullets",
			items: [
				"Store Search is the top of the page in every state; Following is navigation and Patch Notes is the primary reading panel, while My Library is a separate compact import tool.",
				"Brief, Summary and Compare are explicit click-only actions that run as visible Gaming jobs; no AI call runs on mount, on a timer, or on a local import.",
				"AI results cite the exact cached notes/sections or original Steam posts; citations and before/after values are validated server-side against the sanitized snapshots, and a missing baseline is never guessed.",
				"Gaming history is a dedicated store reachable from the Gaming sidebar submenu and the History drawer's Gaming tab — it never mixes with News, Archive or FTS history.",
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
