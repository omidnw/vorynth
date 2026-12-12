import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Routes, Route } from "react-router-dom";
import "@/i18n";
import { GamingPage } from "@/pages/GamingPage.js";
import { GamingSection } from "@/features/settings/GamingSection.js";
import type { GamingGame, GamingNote, GamingStatus } from "@vorynth/types";

/**
 * Gaming page (v1.8.4) — loading/empty/error states, follow via search,
 * classification badges, fallback artwork, offline reading and unfollow.
 * Selectors are roles/accessible names only (no data-test-id).
 */

/** Stand-in for the engine's app_settings store (echoes every write). */
let serverSettings: Record<string, unknown> = {};

const mocks = vi.hoisted(() => ({
	fetchGamingStatus: vi.fn(),
	fetchGamingGames: vi.fn(),
	fetchGamingNotes: vi.fn(),
	searchGamingGames: vi.fn(),
	searchSteamStore: vi.fn(),
	fetchOwnedGames: vi.fn(),
	fetchCachedOwnedGames: vi.fn(),
	clearOwnedGamesCache: vi.fn(),
	followGamingGame: vi.fn(),
	unfollowGamingGame: vi.fn(),
	refreshGaming: vi.fn(),
	refreshGamingGame: vi.fn(),
	refreshGamingArtwork: vi.fn(),
	fetchGamingIntelligenceStatus: vi.fn(),
	generateGamingIntelligence: vi.fn(),
	startGamingIntelligenceJob: vi.fn(),
	fetchJob: vi.fn(),
	fetchGamingGameDetails: vi.fn(),
	unfollowAllGamingGames: vi.fn(),
	deleteGamingData: vi.fn(),
	fetchGamingHistory: vi.fn(),
	fetchGamingHistoryEntry: vi.fn(),
	fetch: vi.fn(),
	clearGamingCache: vi.fn(),
	fetchSteamLibrary: vi.fn(),
	searchSteamLibrary: vi.fn(),
	importSteamGames: vi.fn(),
	openSteamApp: vi.fn(),
	openSteamNote: vi.fn(),
	fetchGamingImages: vi.fn(),
	saveGamingImage: vi.fn(),
	deleteGamingImage: vi.fn(),
	fetchSteamStatus: vi.fn(),
	enableSteamMode: vi.fn(),
	disableSteamMode: vi.fn(),
	fetchPlugins: vi.fn(),
	patchPlugin: vi.fn(),
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
	desktop: true,
}));

vi.mock("@/features/plugins/plugins-folder.js", () => ({
	isTauriShell: () => mocks.desktop,
}));
vi.mock("@/features/plugins/plugins-api.js", () => ({
	fetchPlugins: mocks.fetchPlugins,
	patchPlugin: mocks.patchPlugin,
}));
vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
}));

vi.mock("@/features/gaming/steam-launch.js", () => ({
	openSteamApp: mocks.openSteamApp,
	openSteamNote: mocks.openSteamNote,
}));

vi.mock("@/lib/api/local-capability", () => ({
	getLocalCapability: () => "desktop-artwork-capability",
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	...mocks,
}));

const STATUS: GamingStatus = {
	enabled: true,
	provider: "steam",
	attribution: "Steam (Valve) attribution",
	searchMode: "wikidata",
	mode: "public",
	steam: {
		detected: false,
		optedIn: false,
		libraries: 0,
		apps: 0,
		scannedAt: null,
	},
	discovery: {
		id: "wikidata",
		label: "Wikidata",
		attribution: "Game discovery: Wikidata (CC0).",
	},
	cache: { games: 0, notes: 0, artworkFiles: 0, artworkBytes: 0 },
	limits: {
		refreshMinutes: 30,
		retentionDays: 90,
		maxNotesPerGame: 40,
		maxArtworkFiles: 200,
		maxArtworkBytes: 20 * 1024 * 1024,
	},
	lastRefreshAt: null,
	nextRefreshAt: null,
};

const GAME: GamingGame = {
	provider: "steam",
	appId: "730",
	title: "Counter-Strike 2",
	publisher: "Valve",
	developer: "Valve",
	storeUrl: "https://store.steampowered.com/app/730/",
	artworkUrl: null,
	artworkCached: false,
	favorite: false,
	releaseDate: "Aug 21, 2012",
	followedAt: 1,
	lastRefreshedAt: 2,
	lastError: null,
	noteCount: 2,
};

const GAME_TWO: GamingGame = {
	...GAME,
	appId: "570",
	title: "Dota 2",
	storeUrl: "https://store.steampowered.com/app/570/",
	noteCount: 1,
};

const PATCH: GamingNote = {
	id: "steam:gid-1",
	provider: "steam",
	appId: "730",
	providerItemId: "gid-1",
	title: "Counter-Strike 2 Update",
	url: "https://store.steampowered.com/news/app/730/view/gid-1",
	author: "Vitaliy",
	feedName: "steam_community_announcements",
	feedType: 1,
	tags: ["patchnotes"],
	kind: "patch",
	publishedAt: Date.UTC(2026, 0, 2),
	contentText: "Fixed a ledge in Long A.",
	images: [],
	sourceLabel: "Community Announcements",
	fetchedAt: 3,
};

const ANNOUNCEMENT: GamingNote = {
	...PATCH,
	id: "steam:gid-2",
	providerItemId: "gid-2",
	title: "The Cobbled Road to Singapore",
	kind: "announcement",
	tags: [],
	publishedAt: Date.UTC(2026, 0, 1),
};

function renderPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={["/gaming"]}>
				<GamingPage />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

function renderGamingAndSettings() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={["/gaming"]}>
				<Routes>
					<Route path="/gaming" element={<GamingPage />} />
					<Route path="/settings" element={<GamingSection />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	localStorage.clear();
	mocks.fetchGamingStatus.mockResolvedValue(STATUS);
	mocks.fetchGamingGames.mockResolvedValue([]);
	mocks.fetchGamingNotes.mockResolvedValue({
		appId: "730",
		title: "Counter-Strike 2",
		notes: [PATCH, ANNOUNCEMENT],
		lastRefreshedAt: 2,
		stale: false,
		error: null,
	});
	mocks.searchGamingGames.mockResolvedValue({
		mode: "wikidata",
		results: [],
	});
	mocks.searchSteamStore.mockResolvedValue({
		query: "counter",
		results: [
			{
				provider: "steam",
				appId: "730",
				title: "Counter-Strike 2",
				imageUrl: null,
				storeUrl: "https://store.steampowered.com/app/730/",
				source: "steam-store",
			},
		],
		source: "steam-store",
		unavailable: false,
		attribution: "Store results from Steam (Valve Corporation).",
	});
	mocks.fetchOwnedGames.mockResolvedValue({
		appIds: ["730"],
		games: [{ appId: "730", name: "Counter-Strike 2", playtimeForever: 0 }],
		count: 1,
		source: "steam-web-api",
		note: "membership",
	});
	mocks.fetchCachedOwnedGames.mockResolvedValue(null);
	mocks.clearOwnedGamesCache.mockResolvedValue({ removed: true });
	mocks.followGamingGame.mockResolvedValue(GAME);
	mocks.unfollowGamingGame.mockResolvedValue({ removed: true });
	mocks.refreshGaming.mockResolvedValue({
		refreshed: 1,
		failed: 0,
		skipped: false,
		errors: [],
	});
	mocks.refreshGamingGame.mockResolvedValue({ refreshed: true });
	mocks.refreshGamingArtwork.mockResolvedValue({
		...GAME,
		artworkUrl: "/gaming/artwork/730?v=1",
		artworkCached: true,
	});
	mocks.fetchGamingIntelligenceStatus.mockResolvedValue({
		available: true,
		language: "en",
	});
	mocks.fetch.mockImplementation(
		async () => new Response(new Blob(["artwork-bytes"]), { status: 200 }),
	);
	vi.stubGlobal("fetch", mocks.fetch);
	Object.assign(URL, {
		createObjectURL: vi.fn(() => "blob:gaming-artwork"),
		revokeObjectURL: vi.fn(),
	});
	mocks.fetchSteamLibrary.mockResolvedValue([]);
	mocks.searchSteamLibrary.mockResolvedValue([]);
	mocks.importSteamGames.mockResolvedValue({
		imported: 1,
		skipped: 0,
		invalid: [],
	});
	mocks.openSteamApp.mockResolvedValue(true);
	mocks.openSteamNote.mockResolvedValue(true);
	mocks.fetchGamingImages.mockResolvedValue([]);
	mocks.saveGamingImage.mockImplementation(
		async (input: { noteId: string; url: string }) => ({
			id: `${input.noteId}:saved`,
			appId: "730",
			noteId: input.noteId,
			gameTitle: "Counter-Strike 2",
			noteTitle: "Counter-Strike 2 Update",
			noteUrl: "https://store.steampowered.com/news/app/730/view/gid-1",
			sourceUrl: input.url,
			contentType: "image/png",
			bytes: 10,
			savedAt: 1,
			fileUrl: `/gaming/images/${encodeURIComponent(`${input.noteId}:saved`)}/file`,
		}),
	);
	mocks.deleteGamingImage.mockResolvedValue({ removed: true });
	mocks.fetchSteamStatus.mockResolvedValue({
		detected: false,
		optedIn: false,
		mode: "public",
		libraries: 0,
		apps: 0,
		scannedAt: null,
	});
	mocks.enableSteamMode.mockResolvedValue({});
	mocks.disableSteamMode.mockResolvedValue({});
	mocks.fetchPlugins.mockResolvedValue([
		{ id: "gaming", effectiveEnabled: true, enabled: true },
	]);
	mocks.patchPlugin.mockResolvedValue({});
	// Echo settings writes like the engine, so a persisted Gaming preference
	// survives the post-write refetch.
	serverSettings = {};
	mocks.fetchSettings.mockImplementation(async () => serverSettings);
	mocks.patchSettings.mockImplementation(
		async (patch: Record<string, unknown>) => {
			serverSettings = { ...serverSettings, ...patch };
			return serverSettings;
		},
	);
	mocks.desktop = true;
	mocks.clearGamingCache.mockResolvedValue(STATUS.cache);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("GamingPage — states", () => {
	it("shows the empty state when no game is followed", async () => {
		renderPage();
		expect(
			await screen.findByText("No games followed yet"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
		).toBeInTheDocument();
	});

	it("shows the error state and retries the games query", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockRejectedValueOnce(new Error("offline"));
		renderPage();
		expect(
			await screen.findByText("The followed games could not be loaded."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Try again" }));
		await waitFor(() =>
			expect(mocks.fetchGamingGames.mock.calls.length).toBeGreaterThan(1),
		);
	});

	it("renders followed games with a fallback initial when artwork is missing", async () => {
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();
		expect(await screen.findByText("Counter-Strike 2")).toBeInTheDocument();
		// No artwork URL → decorative fallback initials, no alt-text image.
		expect(
			screen.queryByRole("img", { name: /Artwork for/ }),
		).not.toBeInTheDocument();
		expect(screen.getByText("C2")).toBeInTheDocument();
		// The data card names the source and the stable AppID.
		expect(screen.getByText(/Steam \(Valve\) · AppID 730/)).toBeInTheDocument();
		expect(screen.getByText(/Valve · 2 notes/)).toBeInTheDocument();
	});

	it("labels notes from provider signals and guards the original link", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();
		expect(
			await screen.findByText("Counter-Strike 2 Update"),
		).toBeInTheDocument();
		expect(screen.getAllByText("Patch notes").length).toBeGreaterThan(0);
		expect(screen.getAllByText("Announcements").length).toBeGreaterThan(0);
		const link = screen.getByRole("link", {
			name: "Counter-Strike 2 Update",
		});
		expect(link).toHaveAttribute(
			"href",
			"https://store.steampowered.com/news/app/730/view/gid-1",
		);
		// Leaving the app always asks first and states the source trust.
		await user.click(link);
		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText("Verified Steam source"),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText(
				"https://store.steampowered.com/news/app/730/view/gid-1",
			),
		).toBeInTheDocument();
	});

	it("linkifies bare URLs and labels Steam vs miscellaneous before leaving", async () => {
		const user = userEvent.setup();
		const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					contentText:
						"See https://store.steampowered.com/news/app/774171/view/692026470007046223?l=english and https://example.com/notes.",
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();

		const steamLink = await screen.findByRole("link", {
			name: "https://store.steampowered.com/news/app/774171/view/692026470007046223?l=english",
		});
		await user.click(steamLink);
		let dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText("Verified Steam source"),
		).toBeInTheDocument();
		// Cancelling never leaves the app.
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
		expect(openSpy).not.toHaveBeenCalled();

		await user.click(
			screen.getByRole("link", { name: "https://example.com/notes" }),
		);
		dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText("Miscellaneous source"),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Open in browser" }),
		);
		expect(openSpy).toHaveBeenCalledWith(
			"https://example.com/notes",
			"_blank",
			"noopener,noreferrer",
		);
		openSpy.mockRestore();
	});

	it("renders only verified Steam note images beside the note text", async () => {
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					images: [
						{
							url: "https://clan.fastly.steamstatic.com/images/1/a.png",
							offset: 0,
						},
						{ url: "https://evil.test/b.png", offset: 10 },
					],
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();
		const image = await screen.findByRole("img", {
			name: /Patch note image from Counter-Strike 2/,
		});
		expect(image).toHaveAttribute(
			"src",
			"https://clan.fastly.steamstatic.com/images/1/a.png",
		);
		// Arbitrary hosts are dropped even if a fixture bypasses the engine.
		expect(document.querySelector('img[src*="evil.test"]')).toBeNull();
		// A lazy image must stay laid out while loading — `display:none` would
		// prevent the browser from ever fetching it (the placeholder would stay
		// forever until the modal opened it).
		expect(image).toHaveAttribute("loading", "lazy");
		expect(image.className).not.toContain("hidden");
		fireEvent.load(image);
		await waitFor(() => expect(image).not.toHaveClass("opacity-0"));
	});

	it("previews a note image in a Vorynth modal and saves it explicitly", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					images: [
						{
							url: "https://clan.fastly.steamstatic.com/images/1/a.png",
							offset: 0,
						},
					],
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();

		await user.click(
			await screen.findByRole("button", {
				name: "Preview image from Counter-Strike 2 Update",
			}),
		);
		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByRole("heading", { name: "Patch note image" }),
		).toBeInTheDocument();
		expect(
			within(dialog).getByText("Counter-Strike 2 · Counter-Strike 2 Update"),
		).toBeInTheDocument();
		// The suggestion explains opt-in saving before anything is stored.
		expect(
			within(dialog).getByText("Keep patch-note images?"),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Save to Vorynth" }),
		);
		expect(mocks.saveGamingImage).toHaveBeenCalledWith({
			noteId: "steam:gid-1",
			url: "https://clan.fastly.steamstatic.com/images/1/a.png",
		});
	});

	it("offers a reload when a note image fails to load", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					images: [
						{
							url: "https://clan.fastly.steamstatic.com/images/1/a.png",
							offset: 0,
						},
					],
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();

		const image = await screen.findByRole("img", {
			name: "Patch note image from Counter-Strike 2 Update",
		});
		fireEvent.error(image);
		expect(
			await screen.findByText("This image didn't load."),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Reload" }));
		const retried = await screen.findByRole("img", {
			name: "Patch note image from Counter-Strike 2 Update",
		});
		expect(retried.getAttribute("src")).toContain("vorynthRetry=1");
	});

	it("offers always-save and a persistent 'don't show again' in the image tip", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					images: [
						{
							url: "https://clan.fastly.steamstatic.com/images/1/a.png",
							offset: 0,
						},
					],
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();

		await user.click(
			await screen.findByRole("button", {
				name: "Preview image from Counter-Strike 2 Update",
			}),
		);
		let dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Always save images" }),
		);
		expect(mocks.patchSettings).toHaveBeenCalledWith({
			"gaming.saveNoteImages": true,
		});
		// The accepted image is saved right away too.
		expect(mocks.saveGamingImage).toHaveBeenCalled();

		mocks.patchSettings.mockClear();
		await user.click(within(dialog).getByRole("button", { name: "Close" }));
		await user.click(
			screen.getByRole("button", {
				name: "Preview image from Counter-Strike 2 Update",
			}),
		);
		dialog = await screen.findByRole("dialog");
		// Auto-save is now on, so the suggestion is no longer needed.
		expect(
			within(dialog).queryByRole("button", {
				name: "Don't show me this again",
			}),
		).toBeNull();
	});

	it("remembers a dismissed image tip across reopen", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [
				{
					...PATCH,
					images: [
						{
							url: "https://clan.fastly.steamstatic.com/images/1/a.png",
							offset: 0,
						},
					],
				},
			],
			lastRefreshedAt: 2,
			stale: false,
			error: null,
		});
		renderPage();

		await user.click(
			await screen.findByRole("button", {
				name: "Preview image from Counter-Strike 2 Update",
			}),
		);
		let dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", {
				name: "Don't show me this again",
			}),
		);
		expect(mocks.patchSettings).toHaveBeenCalledWith({
			"ui.tipsDismissed": ["gaming-note-image-save"],
		});

		await user.click(within(dialog).getByRole("button", { name: "Close" }));
		await user.click(
			screen.getByRole("button", {
				name: "Preview image from Counter-Strike 2 Update",
			}),
		);
		dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).queryByRole("button", {
				name: "Don't show me this again",
			}),
		).toBeNull();
	});

	it("keeps cached notes readable when the refresh failed", async () => {
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		mocks.fetchGamingNotes.mockResolvedValue({
			appId: "730",
			title: "Counter-Strike 2",
			notes: [PATCH],
			lastRefreshedAt: 2,
			stale: true,
			error: "Steam news is unreachable",
		});
		renderPage();
		expect(await screen.findByText("Showing cached notes")).toBeInTheDocument();
		expect(screen.getByText("Counter-Strike 2 Update")).toBeInTheDocument();
	});

	it("deselects a favorite filter on the second chip click", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([
			{ ...GAME, favorite: true },
			GAME_TWO,
		]);
		renderPage();

		await screen.findByRole("button", { name: "Notes for Dota 2" });
		const chip = screen.getByRole("button", { name: "Counter-Strike 2" });
		await user.click(chip);
		expect(
			await screen.findByText(/Showing the selected favorites \(1\)/),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Notes for Dota 2" }),
		).toBeNull();

		await user.click(chip);
		expect(
			await screen.findByRole("button", { name: "Notes for Dota 2" }),
		).toBeInTheDocument();
		expect(screen.queryByText(/Showing the selected favorites/)).toBeNull();
	});

	it("filters notes by kind", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();
		await screen.findByText("Counter-Strike 2 Update");
		await user.click(screen.getByRole("button", { name: "Patch notes" }));
		expect(screen.getByText("Counter-Strike 2 Update")).toBeInTheDocument();
		expect(
			screen.queryByText("The Cobbled Road to Singapore"),
		).not.toBeInTheDocument();
	});
});

describe("GamingPage — Steam setup recommendation", () => {
	it("shows while opt-in is off, whether Steam is installed or absent", async () => {
		renderPage();
		expect(
			await screen.findByText("Make Gaming local with Steam"),
		).toBeInTheDocument();
		// Store search remains usable underneath.
		expect(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
		).toBeInTheDocument();
	});

	it("still shows when Steam is detected but not opted in", async () => {
		mocks.fetchGamingStatus.mockResolvedValue({
			...STATUS,
			steam: {
				detected: true,
				optedIn: false,
				libraries: 0,
				apps: 0,
				scannedAt: null,
			},
		});
		renderPage();
		expect(
			await screen.findByText("Make Gaming local with Steam"),
		).toBeInTheDocument();
	});

	it("does not flash while status is still loading", async () => {
		mocks.fetchGamingStatus.mockReturnValue(new Promise(() => {}));
		renderPage();
		expect(
			screen.queryByText("Make Gaming local with Steam"),
		).not.toBeInTheDocument();
	});

	it("hides once local opt-in is enabled", async () => {
		mocks.fetchGamingStatus.mockResolvedValue({
			...STATUS,
			mode: "local",
			searchMode: "local",
			steam: {
				detected: true,
				optedIn: true,
				libraries: 1,
				apps: 1,
				scannedAt: 1,
			},
		});
		renderPage();
		expect(await screen.findByText("Local mode")).toBeInTheDocument();
		expect(
			screen.queryByText("Make Gaming local with Steam"),
		).not.toBeInTheDocument();
	});

	it("shows no prompt outside the desktop shell", async () => {
		mocks.desktop = false;
		renderPage();
		await screen.findByText("No games followed yet");
		expect(
			screen.queryByText("Make Gaming local with Steam"),
		).not.toBeInTheDocument();
	});

	it("navigates to Settings and focuses the exact Steam setup card", async () => {
		const user = userEvent.setup();
		const scroll = vi.fn();
		const original = HTMLElement.prototype.scrollIntoView;
		HTMLElement.prototype.scrollIntoView = scroll;
		try {
			renderGamingAndSettings();
			await user.click(
				await screen.findByRole("button", {
					name: "Set up Steam in Settings",
				}),
			);
			const card = await screen.findByRole("region", {
				name: "Steam on this device",
			});
			await waitFor(() => expect(document.activeElement).toBe(card));
			expect(scroll).toHaveBeenCalled();
			expect(card).toHaveClass("ring-2");
		} finally {
			HTMLElement.prototype.scrollIntoView = original;
		}
	});
});

describe("GamingPage — local Steam mode", () => {
	const LOCAL_STATUS: GamingStatus = {
		...STATUS,
		mode: "local",
		searchMode: "local",
		steam: {
			detected: true,
			optedIn: true,
			libraries: 1,
			apps: 2,
			scannedAt: 1,
			account: {
				steamId64: "76561198000000000",
				personaName: "Test Player",
			},
		},
	};

	it("shows a compact My Library panel while keeping Store Search", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([
			{
				appId: "730",
				name: "Counter-Strike 2",
				installdir: "cs2",
				library: "/steam",
				imported: false,
			},
			{
				appId: "570",
				name: "Dota 2",
				installdir: "dota",
				library: "/steam",
				imported: false,
			},
		]);
		renderPage();

		expect(await screen.findByText("Local mode")).toBeInTheDocument();
		expect(screen.getByText("My Library")).toBeInTheDocument();
		// Store search is still available in local mode (independent flow).
		expect(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
		).toBeInTheDocument();
		// The import tool starts collapsed so it stays a compact secondary area.
		expect(
			screen.queryByRole("textbox", { name: /Search installed games/ }),
		).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Import games" }));
		expect(
			await screen.findByRole("textbox", { name: /Search installed games/ }),
		).toBeInTheDocument();
		// Truthful labels: installed list, not purchases/ownership.
		expect((await screen.findAllByText(/Installed/)).length).toBeGreaterThan(0);
		expect(
			screen.getByText(/not a purchase, ownership, or full-store list/),
		).toBeInTheDocument();

		await user.click(
			await screen.findByRole("checkbox", { name: /Counter-Strike 2/ }),
		);
		await user.click(screen.getByRole("button", { name: "Import selected" }));
		expect(mocks.importSteamGames).toHaveBeenCalledWith(["730"]);
	});

	it("shows exactly 3 installed games, searches the full library before slicing, and preserves selection", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		const apps = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"].map(
			(name, index) => ({
				appId: String(1000 + index),
				name,
				installdir: name.toLowerCase(),
				library: "/steam",
				imported: false,
			}),
		);
		mocks.fetchSteamLibrary.mockResolvedValue(apps);
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		const importList = await screen.findByRole("list", {
			name: "Games to import",
		});
		expect(within(importList).getAllByRole("checkbox")).toHaveLength(3);
		expect(
			screen.getByText("5 installed games · showing 3"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Show all (5)" }),
		).toBeInTheDocument();

		// Select Alpha (visible), then search an offscreen record and select Echo.
		await user.click(screen.getByRole("checkbox", { name: /Alpha/ }));
		const search = screen.getByRole("textbox", {
			name: /Search installed games/,
		});
		await user.clear(search);
		await user.type(search, "Echo");
		await user.click(await screen.findByRole("checkbox", { name: /Echo/ }));
		await user.click(screen.getByRole("button", { name: "Import selected" }));
		expect(mocks.importSteamGames).toHaveBeenCalledWith(["1000", "1004"]);
	});

	it("searches all 100+ library records before the three-row limit", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue(
			Array.from({ length: 120 }, (_, index) => ({
				appId: String(5000 + index),
				name: `Library Game ${index}`,
				installdir: `game-${index}`,
				library: "/steam",
				imported: false,
			})),
		);
		renderPage();
		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		const importList = await screen.findByRole("list", {
			name: "Games to import",
		});
		expect(within(importList).getAllByRole("checkbox")).toHaveLength(3);
		await user.type(
			screen.getByRole("textbox", { name: /Search installed games/ }),
			"Library Game 110",
		);
		expect(
			await screen.findByRole("checkbox", { name: /Library Game 110/ }),
		).toBeInTheDocument();
	});

	it("shows independent Installed, Following, and In Steam Library badges", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([
			{
				appId: "730",
				name: "Counter-Strike 2",
				installdir: "cs2",
				library: "/steam",
				imported: true,
			},
		]);
		renderPage();
		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		expect((await screen.findAllByText("Installed")).length).toBeGreaterThan(0);
		expect((await screen.findAllByText("Following")).length).toBeGreaterThan(0);
		// Owned lookup is optional and only proves library membership.
		await user.type(
			screen.getByLabelText("Steam Web API key"),
			"synthetic-key",
		);
		await user.click(screen.getByRole("button", { name: "Load my library" }));
		expect(await screen.findByText("In Steam Library")).toBeInTheDocument();
		expect(mocks.fetchOwnedGames).toHaveBeenCalledWith({
			apiKey: "synthetic-key",
			steamId: "76561198000000000",
		});
	});

	it("fetches artwork only when the user asks for an imported game with none", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchGamingGames.mockResolvedValue([
			{ ...GAME, installed: true, artworkUrl: null, artworkCached: false },
		]);
		renderPage();
		await screen.findByText("Counter-Strike 2");
		// No artwork fetch from import/mount.
		expect(mocks.fetch).not.toHaveBeenCalled();
		await user.click(
			screen.getByRole("button", {
				name: "Fetch Steam artwork for Counter-Strike 2",
			}),
		);
		expect(mocks.refreshGamingArtwork).toHaveBeenCalledWith("730");
	});

	it("renders protected cached artwork in Following and the reader with the capability header", async () => {
		mocks.fetchGamingGames.mockResolvedValue([
			{ ...GAME, artworkUrl: "/gaming/artwork/730?v=1", artworkCached: true },
		]);
		renderPage();

		await waitFor(() => expect(mocks.fetch).toHaveBeenCalled());
		const call = mocks.fetch.mock.calls[0] as [string, RequestInit] | undefined;
		expect(String(call?.[0])).toContain("/gaming/artwork/730");
		expect(call?.[1]?.headers).toMatchObject({
			"X-Vorynth-Local-Capability": "desktop-artwork-capability",
		});

		await waitFor(() =>
			expect(
				screen.getAllByRole("img", {
					name: "Artwork for Counter-Strike 2",
				}),
			).toHaveLength(2),
		);
		const images = screen.getAllByRole("img", {
			name: "Artwork for Counter-Strike 2",
		});
		// One in Following, one in the Patch Notes reader.
		expect(images).toHaveLength(2);
		expect(
			images.every(
				(image) => image.getAttribute("src") === "blob:gaming-artwork",
			),
		).toBe(true);
	});

	it("searches account-library games that are not installed and follows one explicitly", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([
			{
				appId: "730",
				name: "Counter-Strike 2",
				installdir: "cs2",
				library: "/steam",
				imported: false,
			},
		]);
		mocks.fetchOwnedGames.mockResolvedValue({
			appIds: ["730", "999"],
			games: [
				{ appId: "730", name: "Counter-Strike 2", playtimeForever: 0 },
				{ appId: "999", name: "Owned Game", playtimeForever: 60 },
			],
			count: 2,
			source: "steam-web-api",
			note: "membership",
		});
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		// The account is detected locally, so there is no SteamID64 field.
		expect(
			await screen.findByText("Steam account: Test Player"),
		).toBeInTheDocument();
		expect(
			screen.queryByLabelText("SteamID64 (17 digits)"),
		).not.toBeInTheDocument();
		await user.type(
			screen.getByLabelText("Steam Web API key"),
			"synthetic-key",
		);
		await user.click(screen.getByRole("button", { name: "Load my library" }));

		// The detected SteamID64 is used automatically.
		expect(mocks.fetchOwnedGames).toHaveBeenCalledWith({
			apiKey: "synthetic-key",
			steamId: "76561198000000000",
		});

		const search = await screen.findByRole("textbox", {
			name: /Search installed or Steam Library games/,
		});
		await user.type(search, "Owned Game");
		expect(await screen.findByText("Owned Game")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Follow" }));
		expect(mocks.followGamingGame).toHaveBeenCalledWith({
			appId: "999",
			source: "store",
			title: "Owned Game",
		});
	});

	it("loads the account library from cache without a key", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([
			{
				appId: "730",
				name: "Counter-Strike 2",
				installdir: "cs2",
				library: "/steam",
				imported: false,
			},
		]);
		mocks.fetchCachedOwnedGames.mockResolvedValue({
			appIds: ["730", "999"],
			games: [{ appId: "999", name: "Owned Game", playtimeForever: 60 }],
			count: 2,
			source: "steam-web-api",
			note: "membership",
			fetchedAt: Date.UTC(2026, 0, 2),
			fromCache: true,
		});
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		expect(await screen.findByText("Owned Game")).toBeInTheDocument();
		expect(
			screen.getByText(/Loaded from this device's cache/),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Refresh library" }),
		).toBeInTheDocument();
		// No key, no Valve request: the cache is enough.
		expect(mocks.fetchOwnedGames).not.toHaveBeenCalled();
	});

	it("refreshes the cached library with the saved key", async () => {
		const user = userEvent.setup();
		localStorage.setItem("vorynth.gaming.steamApiKey", "synthetic-key");
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([]);
		mocks.fetchCachedOwnedGames.mockResolvedValue({
			appIds: ["999"],
			games: [{ appId: "999", name: "Owned Game", playtimeForever: 60 }],
			count: 1,
			source: "steam-web-api",
			note: "membership",
			fetchedAt: Date.UTC(2026, 0, 2),
			fromCache: true,
		});
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		await user.click(
			await screen.findByRole("button", { name: "Refresh library" }),
		);
		expect(mocks.fetchOwnedGames).toHaveBeenCalledWith({
			apiKey: "synthetic-key",
			steamId: "76561198000000000",
		});
	});

	it("clears the cached account library on request", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchSteamLibrary.mockResolvedValue([]);
		mocks.fetchCachedOwnedGames.mockResolvedValue({
			appIds: ["999"],
			games: [{ appId: "999", name: "Owned Game", playtimeForever: 60 }],
			count: 1,
			source: "steam-web-api",
			note: "membership",
			fetchedAt: Date.UTC(2026, 0, 2),
			fromCache: true,
		});
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		await user.click(
			await screen.findByRole("button", { name: "Clear library data" }),
		);
		expect(mocks.clearOwnedGamesCache).toHaveBeenCalledWith(
			"76561198000000000",
		);
	});

	it("remembers an accepted key on this device and can forget it", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		await user.type(
			screen.getByLabelText("Steam Web API key"),
			"synthetic-key",
		);
		expect(
			screen.getByRole("checkbox", { name: /Remember this key/ }),
		).toBeChecked();
		await user.click(screen.getByRole("button", { name: "Load my library" }));

		expect(
			await screen.findByText(
				"Using the Steam Web API key saved on this device.",
			),
		).toBeInTheDocument();
		expect(localStorage.getItem("vorynth.gaming.steamApiKey")).toBe(
			"synthetic-key",
		);

		await user.click(screen.getByRole("button", { name: "Forget saved key" }));
		expect(localStorage.getItem("vorynth.gaming.steamApiKey")).toBeNull();
		expect(screen.getByLabelText("Steam Web API key")).toBeInTheDocument();
	});

	it("keeps manual SteamID64 and key entry under Advanced", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		await user.click(screen.getByRole("button", { name: "Advanced" }));
		const manualId = await screen.findByLabelText("SteamID64 (17 digits)");
		await user.type(manualId, "76561198000000009");
		await user.type(
			screen.getByLabelText("Steam Web API key"),
			"synthetic-key",
		);
		await user.click(screen.getByRole("button", { name: "Load my library" }));
		expect(mocks.fetchOwnedGames).toHaveBeenCalledWith({
			apiKey: "synthetic-key",
			steamId: "76561198000000009",
		});
	});

	it("explains the missing account and opens Advanced when none is detected", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue({
			...LOCAL_STATUS,
			steam: { ...LOCAL_STATUS.steam, account: null },
		});
		renderPage();

		await screen.findByText("My Library");
		await user.click(screen.getByRole("button", { name: "Import games" }));
		expect(
			await screen.findByText(/no signed-in account could be read/),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Load my library" }),
		).toBeDisabled();
		await user.click(
			screen.getByRole("button", { name: "Enter details manually" }),
		);
		expect(
			await screen.findByLabelText("SteamID64 (17 digits)"),
		).toBeInTheDocument();
	});

	it("opens the real Steam client from the store action when Steam is installed", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchGamingGames.mockResolvedValue([{ ...GAME, installed: true }]);
		renderPage();

		expect(
			await screen.findByRole("button", { name: "Fetch notes (online)" }),
		).toBeInTheDocument();
		expect(screen.getByText("Installed")).toBeInTheDocument();
		// Opening a local game reads cached notes only — refresh is false.
		await waitFor(() =>
			expect(mocks.fetchGamingNotes).toHaveBeenCalledWith("730", false),
		);
		// With a detected Steam client the store action opens Steam, not a browser tab.
		const storeButton = screen.getByRole("button", { name: "Steam store" });
		await user.click(storeButton);
		expect(mocks.openSteamApp).toHaveBeenCalledWith("730");
	});

	it("recommends opening Steam notes inside the Steam client", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();

		const links = await screen.findAllByRole("link", { name: "Read on Steam" });
		await user.click(links[0]!);
		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText("Verified Steam source"),
		).toBeInTheDocument();
		expect(within(dialog).getByText("Recommended")).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Open in Steam" }),
		);
		expect(mocks.openSteamNote).toHaveBeenCalledWith(
			"https://store.steampowered.com/news/app/730/view/gid-1",
		);
		await waitFor(() =>
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
		);
	});

	it("keeps the browser fallback and reports a failed Steam launch", async () => {
		const user = userEvent.setup();
		mocks.openSteamNote.mockResolvedValue(false);
		mocks.fetchGamingStatus.mockResolvedValue(LOCAL_STATUS);
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();

		const links = await screen.findAllByRole("link", { name: "Read on Steam" });
		await user.click(links[0]!);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Open in Steam" }),
		);
		expect(
			await within(dialog).findByText(/Steam could not be opened/),
		).toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Open in browser" }),
		).toBeInTheDocument();
	});

	it("offers no Steam action when Steam is not detected", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue(STATUS);
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();

		const links = await screen.findAllByRole("link", { name: "Read on Steam" });
		await user.click(links[0]!);
		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).queryByRole("button", { name: "Open in Steam" }),
		).not.toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Open in browser" }),
		).toBeInTheDocument();
	});

	it("keeps the store action as an external link when Steam is not installed", async () => {
		mocks.fetchGamingStatus.mockResolvedValue(STATUS);
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();

		const storeLink = await screen.findByRole("link", { name: "Steam store" });
		expect(storeLink).toHaveAttribute(
			"href",
			"https://store.steampowered.com/app/730/",
		);
		expect(storeLink).toHaveAttribute("target", "_blank");
		expect(
			screen.queryByRole("button", { name: "Steam store" }),
		).not.toBeInTheDocument();
	});
});

describe("GamingPage — hierarchy and navigation", () => {
	it("selects a game from Following and reads its notes", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME, GAME_TWO]);
		renderPage();
		await screen.findByText("Counter-Strike 2");
		await user.click(screen.getByRole("button", { name: "Notes for Dota 2" }));
		await waitFor(() =>
			expect(mocks.fetchGamingNotes).toHaveBeenCalledWith("570", true),
		);
	});

	it("offers a working Find a game action when nothing is followed", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByText("No games followed yet");
		expect(screen.getByText("Select a game")).toBeInTheDocument();
		const actions = screen.getAllByRole("button", { name: "Find a game" });
		await user.click(actions[0]!);
		expect(document.activeElement).toBe(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
		);
	});

	it("shows 10 followed cards, Load More, and a search above them", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue(
			Array.from({ length: 12 }, (_, index) => ({
				...GAME,
				appId: String(3000 + index),
				title: `Game ${index}`,
				noteCount: 1,
			})),
		);
		renderPage();

		expect(await screen.findByText("Showing 10 of 12")).toBeInTheDocument();
		expect(
			screen.getAllByRole("button", { name: /^Notes for Game / }),
		).toHaveLength(10);

		await user.click(screen.getByRole("button", { name: "Load More" }));
		expect(await screen.findByText("Showing 12 of 12")).toBeInTheDocument();
		expect(
			screen.getAllByRole("button", { name: /^Notes for Game / }),
		).toHaveLength(12);

		await user.type(
			screen.getByRole("textbox", { name: /Search title, AppID/ }),
			"Game 11",
		);
		expect(await screen.findByText("Showing 1 of 1")).toBeInTheDocument();
		expect(
			screen.getAllByRole("button", { name: /^Notes for Game / }),
		).toHaveLength(1);
		expect(
			screen.queryByRole("button", { name: "Load More" }),
		).not.toBeInTheDocument();
	});

	it("no longer hides Gaming history behind an overflow menu (v1.8.5)", async () => {
		renderPage();
		await screen.findByText("No games followed yet");
		expect(
			screen.queryByRole("button", { name: "More Gaming actions" }),
		).not.toBeInTheDocument();
	});
});

describe("GamingPage — follow & unfollow", () => {
	it("offers idle Steam suggestions and runs the chosen search", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByText("No games followed yet");
		await user.click(
			await screen.findByRole("button", {
				name: "Search Steam for THE FINALS",
			}),
		);
		await waitFor(() =>
			expect(mocks.searchSteamStore).toHaveBeenCalledWith("THE FINALS"),
		);
	});

	it("searches the Steam Store and follows a non-installed result", async () => {
		const user = userEvent.setup();
		renderPage();
		await screen.findByText("No games followed yet");
		await user.type(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
			"counter",
		);
		await user.click(screen.getByRole("button", { name: "Search" }));
		expect(await screen.findByText("Counter-Strike 2")).toBeInTheDocument();
		expect(screen.getByText("Steam Store")).toBeInTheDocument();
		await user.click(await screen.findByRole("button", { name: "Follow" }));
		expect(mocks.followGamingGame).toHaveBeenCalledWith({
			appId: "730",
			source: "store",
			title: "Counter-Strike 2",
		});
	});

	it("shows a labeled browser fallback when Steam is not installed", async () => {
		const user = userEvent.setup();
		mocks.searchSteamStore.mockResolvedValue({
			query: "counter",
			results: [],
			source: "steam-store",
			unavailable: true,
			attribution: "Store results from Steam (Valve Corporation).",
		});
		renderPage();
		await user.type(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
			"counter",
		);
		await user.click(screen.getByRole("button", { name: "Search" }));
		expect(
			await screen.findByText("Steam Store search is unavailable right now."),
		).toBeInTheDocument();
		const fallback = screen.getByRole("link", { name: "Open Steam Store" });
		expect(fallback).toHaveAttribute(
			"href",
			"https://store.steampowered.com/search/?term=counter",
		);
	});

	it("opens the real Steam client when Steam is installed and search fails", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingStatus.mockResolvedValue({
			...STATUS,
			steam: {
				detected: true,
				optedIn: false,
				libraries: 0,
				apps: 0,
				scannedAt: null,
			},
		});
		mocks.searchSteamStore.mockResolvedValue({
			query: "counter",
			results: [],
			source: "steam-store",
			unavailable: true,
			attribution: "Store results from Steam (Valve Corporation).",
		});
		renderPage();
		await user.type(
			screen.getByRole("textbox", { name: "Steam Store Search" }),
			"counter",
		);
		await user.click(screen.getByRole("button", { name: "Search" }));
		expect(
			await screen.findByText("Steam Store search is unavailable right now."),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Open Steam Store" }),
		).toBeInTheDocument();
	});

	it("confirms before unfollowing a game", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGames.mockResolvedValue([GAME]);
		renderPage();
		await user.click(
			await screen.findByRole("button", {
				name: "Unfollow Counter-Strike 2",
			}),
		);
		const dialog = screen.getByRole("alertdialog");
		expect(within(dialog).getByText("Unfollow this game?")).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Unfollow" }));
		expect(mocks.unfollowGamingGame).toHaveBeenCalledWith(
			"730",
			expect.anything(),
		);
	});
});
