import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import "@/i18n";
import { GamingPage } from "@/pages/GamingPage.js";
import { citationReaderHref } from "@/features/gaming/citation-target.js";
import type {
	GamingCitation,
	GamingGame,
	GamingIntelligenceRecord,
	GamingNote,
	GamingNotesResponse,
	GamingPatchSnapshot,
	GamingStatus,
} from "@vorynth/types";

/**
 * Exact-passage citation navigation in the real Gaming reader (v1.8.4). The URL
 * carries only trusted ids; the stored record supplies the verified anchor; the
 * current cached note must match the stored snapshot before a <mark> renders.
 */

const mocks = vi.hoisted(() => ({
	fetchGamingStatus: vi.fn(),
	fetchGamingGames: vi.fn(),
	fetchGamingNotes: vi.fn(),
	fetchGamingHistoryEntry: vi.fn(),
	fetchGamingIntelligenceStatus: vi.fn(),
	generateGamingIntelligence: vi.fn(),
	fetchGamingHistory: vi.fn(),
	refreshGaming: vi.fn(),
	refreshGamingArtwork: vi.fn(),
	refreshGamingGame: vi.fn(),
	unfollowGamingGame: vi.fn(),
	followGamingGame: vi.fn(),
	searchSteamStore: vi.fn(),
	searchGamingGames: vi.fn(),
	fetchOwnedGames: vi.fn(),
	fetchCachedOwnedGames: vi.fn(),
	clearOwnedGamesCache: vi.fn(),
	fetchSteamLibrary: vi.fn(),
	importSteamGames: vi.fn(),
	fetchSteamStatus: vi.fn(),
	enableSteamMode: vi.fn(),
	disableSteamMode: vi.fn(),
	fetchPlugins: vi.fn(),
	patchPlugin: vi.fn(),
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
	clearGamingCache: vi.fn(),
	openSteamApp: vi.fn(),
	openSteamNote: vi.fn(),
	fetchGamingImages: vi.fn(),
	saveGamingImage: vi.fn(),
	deleteGamingImage: vi.fn(),
	desktop: true,
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({ ...mocks }));
vi.mock("@/features/plugins/plugins-folder.js", () => ({
	isTauriShell: () => mocks.desktop,
}));
vi.mock("@/features/gaming/steam-launch.js", () => ({
	openSteamApp: mocks.openSteamApp,
	openSteamNote: mocks.openSteamNote,
}));
vi.mock("@/features/plugins/plugins-api.js", () => ({
	fetchPlugins: mocks.fetchPlugins,
	patchPlugin: mocks.patchPlugin,
}));
vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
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
	cache: { games: 1, notes: 2, artworkFiles: 0, artworkBytes: 0 },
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
	appId: "774171",
	title: "Muse Dash",
	publisher: "PeroPeroGames",
	developer: "PeroPeroGames",
	storeUrl: "https://store.steampowered.com/app/774171/",
	artworkUrl: null,
	artworkCached: false,
	favorite: false,
	releaseDate: null,
	followedAt: 1,
	lastRefreshedAt: 2,
	lastError: null,
	noteCount: 2,
};

const LATEST_CONTENT =
	"Alpha. Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.";
const EARLIER_CONTENT = "Damage was 18. Cooldown was 12s.";

function note(
	id: string,
	title: string,
	publishedAt: number,
	contentText: string,
): GamingNote {
	return {
		id,
		provider: "steam",
		appId: "774171",
		providerItemId: id.split(":")[1] ?? id,
		title,
		url: `https://store.steampowered.com/news/app/774171/view/${id}`,
		author: null,
		feedName: "steam_community_announcements",
		feedType: 1,
		tags: ["patchnotes"],
		kind: "patch",
		publishedAt,
		contentText,
		images: [],
		sourceLabel: "Community Announcements",
		fetchedAt: 3,
	};
}

const LATEST = note(
	"steam:gid-3",
	"Muse Dash 3.2",
	Date.UTC(2026, 2, 1),
	LATEST_CONTENT,
);
const EARLIER = note(
	"steam:gid-2",
	"Muse Dash 3.1",
	Date.UTC(2026, 1, 1),
	EARLIER_CONTENT,
);

function snapshot(
	source: GamingNote,
	role: "latest" | "baseline",
): GamingPatchSnapshot {
	return {
		id: source.id,
		title: source.title,
		url: source.url,
		publishedAt: source.publishedAt,
		sourceLabel: source.sourceLabel,
		kind: "patch",
		contentText: source.contentText,
		contentHash: `hash-${source.id}`,
		role,
	};
}

function citation(
	n: number,
	source: GamingNote,
	role: "latest" | "baseline",
	quote: string,
): GamingCitation {
	const start = source.contentText.indexOf(quote);
	const before = source.contentText.slice(Math.max(0, start - 40), start);
	const after = source.contentText.slice(
		start + quote.length,
		Math.min(source.contentText.length, start + quote.length + 40),
	);
	return {
		n,
		noteId: source.id,
		title: source.title,
		url: source.url,
		publishedAt: source.publishedAt,
		sourceLabel: source.sourceLabel,
		kind: "patch",
		role,
		anchor: {
			quote,
			contentHash: `hash-${source.id}`,
			occurrence: 0,
			before,
			after,
		},
	};
}

function makeRecord(
	latest: GamingNote = LATEST,
	earlier: GamingNote = EARLIER,
): GamingIntelligenceRecord {
	const latestSnapshot = snapshot(latest, "latest");
	const earlierSnapshot = snapshot(earlier, "baseline");
	return {
		id: "record-1",
		sourcePlugin: "gaming",
		provider: "steam",
		providerAppId: "774171",
		gameTitle: "Muse Dash",
		kind: "compare",
		language: "en",
		inputHash: "hash-record",
		latest: latestSnapshot,
		baseline: earlierSnapshot,
		payload: {
			kind: "compare",
			headline: "Damage is up [1][2].",
			summary: "Damage rose from 18 to 24 [1][2].",
			points: [],
			changes: [],
			implications: [],
			fixes: [],
			citations: [
				citation(1, latest, "latest", "Damage increased from 20 to 24."),
				citation(2, earlier, "baseline", "Damage was 18."),
			],
			sources: [latestSnapshot, earlierSnapshot],
			comparison: {
				latestNoteId: latest.id,
				baselineNoteId: earlier.id,
				latestPublishedAt: latest.publishedAt,
				baselinePublishedAt: earlier.publishedAt,
			},
			language: "en",
			generatedAt: Date.UTC(2026, 2, 2),
			aiGenerated: true,
		},
		tokensUsed: 30,
		createdAt: Date.UTC(2026, 2, 2),
		updatedAt: Date.UTC(2026, 2, 2),
	};
}

function notesResponse(notes: GamingNote[]): GamingNotesResponse {
	return {
		appId: "774171",
		title: "Muse Dash",
		notes,
		lastRefreshedAt: 2,
		stale: false,
		error: null,
	};
}

const scroll = vi.fn();
const originalScroll = HTMLElement.prototype.scrollIntoView;

function renderAt(entry: string) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={[entry]}>
				<Routes>
					<Route path="/gaming" element={<GamingPage />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

function RepeatHarness({ nonce }: { nonce: number }) {
	const navigate = useNavigate();
	return (
		<>
			<button
				type="button"
				onClick={() =>
					navigate(
						citationReaderHref({
							provider: "steam",
							appId: "774171",
							noteId: "steam:gid-3",
							recordId: "record-1",
							n: 1,
							nonce,
						}),
					)
				}
			>
				Repeat citation
			</button>
			<GamingPage />
		</>
	);
}

function renderRepeat(entry: string) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={[entry]}>
				<Routes>
					<Route path="/gaming" element={<RepeatHarness nonce={99} />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	HTMLElement.prototype.scrollIntoView = scroll;
	document.documentElement.dir = "ltr";
	vi.stubGlobal(
		"matchMedia",
		vi.fn(() => ({
			matches: false,
			media: "",
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	);
	mocks.fetchGamingStatus.mockResolvedValue(STATUS);
	mocks.fetchGamingGames.mockResolvedValue([GAME]);
	mocks.fetchGamingNotes.mockResolvedValue(notesResponse([LATEST, EARLIER]));
	mocks.fetchGamingHistoryEntry.mockResolvedValue(makeRecord());
	mocks.fetchGamingIntelligenceStatus.mockResolvedValue({
		available: true,
		language: "en",
	});
	mocks.fetchGamingHistory.mockResolvedValue({
		items: [],
		providers: [],
		kinds: [],
	});
	mocks.fetchSteamLibrary.mockResolvedValue([]);
	mocks.fetchGamingImages.mockResolvedValue([]);
	mocks.fetchCachedOwnedGames.mockResolvedValue(null);
	mocks.fetchOwnedGames.mockResolvedValue({
		appIds: [],
		games: [],
		count: 0,
		source: "steam-web-api",
		note: "",
	});
	mocks.importSteamGames.mockResolvedValue({
		imported: 0,
		skipped: 0,
		invalid: [],
	});
	mocks.fetchPlugins.mockResolvedValue([
		{ id: "gaming", effectiveEnabled: true, enabled: true },
	]);
	mocks.patchPlugin.mockResolvedValue({});
	mocks.fetchSettings.mockResolvedValue({});
	mocks.patchSettings.mockResolvedValue({});
	mocks.openSteamApp.mockResolvedValue(true);
	mocks.desktop = true;
});

afterEach(() => {
	HTMLElement.prototype.scrollIntoView = originalScroll;
	document.documentElement.dir = "ltr";
	vi.unstubAllGlobals();
});

const LATEST_URL =
	"/gaming?game=774171&provider=steam&note=steam%3Agid-3&record=record-1&cite=1&nonce=1";
const EARLIER_URL =
	"/gaming?game=774171&provider=steam&note=steam%3Agid-2&record=record-1&cite=2&nonce=3";

describe("Gaming citation navigation", () => {
	it("highlights the exact cited passage, scrolls and focuses it", async () => {
		renderAt(LATEST_URL);
		const text = await screen.findByText("Damage increased from 20 to 24.");
		const mark = text.closest("mark");
		expect(mark).not.toBeNull();
		expect(mark?.textContent).toBe("Damage increased from 20 to 24.");
		await waitFor(() => expect(scroll).toHaveBeenCalled());
		expect(document.activeElement).toBe(mark);
	});

	it("reopens the cited history record in the AI panel", async () => {
		renderAt(LATEST_URL);
		await screen.findByText("Damage increased from 20 to 24.");
		// The stored analysis itself is open (not only the highlighted note).
		expect(
			await screen.findByRole("button", { name: "Regenerate" }),
		).toBeInTheDocument();
	});

	it("targets the baseline patch independently in a comparison", async () => {
		renderAt(EARLIER_URL);
		const text = await screen.findByText("Damage was 18.");
		const mark = text.closest("mark");
		expect(mark).not.toBeNull();
		await waitFor(() => expect(document.activeElement).toBe(mark));
	});

	it("repeats the scroll/focus on a new citation nonce", async () => {
		const user = userEvent.setup();
		renderRepeat(LATEST_URL);
		await screen.findByText("Damage increased from 20 to 24.");
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		await user.click(screen.getByRole("button", { name: "Repeat citation" }));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
		expect(document.activeElement?.textContent).toBe(
			"Damage increased from 20 to 24.",
		);
	});

	it("waits for the reader and target before scrolling", async () => {
		let release!: (value: GamingNotesResponse) => void;
		mocks.fetchGamingNotes.mockReturnValue(
			new Promise<GamingNotesResponse>((resolve) => {
				release = resolve;
			}),
		);
		renderAt(LATEST_URL);
		await waitFor(() => expect(mocks.fetchGamingNotes).toHaveBeenCalled());
		expect(screen.queryByText("Damage increased from 20 to 24.")).toBeNull();
		expect(scroll).not.toHaveBeenCalled();
		release(notesResponse([LATEST, EARLIER]));
		const text = await screen.findByText("Damage increased from 20 to 24.");
		expect(text.closest("mark")).not.toBeNull();
		await waitFor(() => expect(scroll).toHaveBeenCalled());
	});

	it("falls back without highlighting when the cached note changed", async () => {
		mocks.fetchGamingNotes.mockResolvedValue(
			notesResponse([
				note(
					"steam:gid-3",
					"Muse Dash 3.2",
					Date.UTC(2026, 2, 1),
					"Alpha. Damage increased from 20 to 25. Cooldown reduced from 12s to 10s.",
				),
				EARLIER,
			]),
		);
		renderAt(LATEST_URL);
		expect(
			await screen.findByText("The exact passage could not be highlighted"),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"The cached note changed after this analysis was generated.",
			),
		).toBeInTheDocument();
		expect(document.querySelector("mark")).toBeNull();
	});

	it("falls back when the cited note is no longer cached", async () => {
		mocks.fetchGamingNotes.mockResolvedValue(notesResponse([EARLIER]));
		renderAt(LATEST_URL);
		expect(
			await screen.findByText(
				"This patch note is no longer in the local cache.",
			),
		).toBeInTheDocument();
		expect(document.querySelector("mark")).toBeNull();
	});

	it("renders note markup as safe text, never as DOM", async () => {
		const unsafe = note(
			"steam:gid-3",
			"Muse Dash 3.2",
			Date.UTC(2026, 2, 1),
			"Alpha. Damage increased from 20 to 24. <script>alert(1)</script> <b>bold</b>",
		);
		mocks.fetchGamingNotes.mockResolvedValue(notesResponse([unsafe, EARLIER]));
		mocks.fetchGamingHistoryEntry.mockResolvedValue(
			makeRecord(unsafe, EARLIER),
		);
		const { container } = renderAt(LATEST_URL);
		await screen.findByText("Damage increased from 20 to 24.");
		expect(container.querySelector("script")).toBeNull();
		expect(container.querySelector("b")).toBeNull();
		expect(container.textContent).toContain("<script>alert(1)</script>");
	});

	it("respects prefers-reduced-motion", async () => {
		vi.stubGlobal(
			"matchMedia",
			vi.fn(() => ({
				matches: true,
				media: "(prefers-reduced-motion: reduce)",
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		);
		renderAt(LATEST_URL);
		await screen.findByText("Damage increased from 20 to 24.");
		await waitFor(() =>
			expect(scroll).toHaveBeenCalledWith(
				expect.objectContaining({ behavior: "auto" }),
			),
		);
	});

	it("highlights in an RTL document", async () => {
		document.documentElement.dir = "rtl";
		renderAt(LATEST_URL);
		const text = await screen.findByText("Damage increased from 20 to 24.");
		expect(text.closest("mark")).not.toBeNull();
		await waitFor(() => expect(scroll).toHaveBeenCalled());
	});
});
