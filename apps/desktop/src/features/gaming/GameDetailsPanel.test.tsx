import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/i18n";
import { GameDetailsPanel } from "@/features/gaming/GameDetailsPanel.js";
import type { GamingGame, GamingGameDetails } from "@vorynth/types";

/**
 * Game details (v1.8.5) — one explicit Steam request when the panel opens,
 * provider-shaped values rendered, missing values omitted.
 */

const mocks = vi.hoisted(() => ({
	fetchGamingGameDetails: vi.fn(),
	fetchGamingImages: vi.fn(),
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingGameDetails: mocks.fetchGamingGameDetails,
	fetchGamingImages: mocks.fetchGamingImages,
}));
vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
}));

const GAME: GamingGame = {
	provider: "steam",
	appId: "400",
	title: "Portal",
	publisher: "Valve",
	developer: "Valve",
	storeUrl: "https://store.steampowered.com/app/400/",
	artworkUrl: null,
	artworkCached: false,
	favorite: false,
	releaseDate: "10 Oct, 2007",
	followedAt: 1,
	lastRefreshedAt: 2,
	lastError: null,
	noteCount: 1,
};

const DETAILS: GamingGameDetails = {
	appId: "400",
	name: "Portal",
	type: "game",
	shortDescription: "A puzzle game.",
	detailedDescription: "Think with portals.",
	developers: ["Valve"],
	publishers: ["Valve"],
	genres: ["Action"],
	categories: ["Single-player"],
	releaseDate: "10 Oct, 2007",
	comingSoon: false,
	platforms: { windows: true, mac: false, linux: true },
	price: {
		currency: "USD",
		initial: 999,
		final: 499,
		discountPercent: 50,
		formatted: "$4.99",
	},
	isFree: false,
	metacritic: { score: 90, url: null },
	recommendations: 123456,
	website: null,
	supportedLanguages: "English",
	headerImage: null,
	screenshots: [],
	movies: [],
	fetchedAt: Date.UTC(2026, 11, 7),
};

function renderPanel() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<GameDetailsPanel game={GAME} />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	mocks.fetchSettings.mockResolvedValue({});
	mocks.fetchGamingImages.mockResolvedValue([]);
	mocks.fetchGamingGameDetails.mockResolvedValue(DETAILS);
});

describe("GameDetailsPanel", () => {
	it("does not fetch Steam details until the reader asks", async () => {
		const user = userEvent.setup();
		renderPanel();
		expect(screen.getByText("Details")).toBeInTheDocument();
		expect(mocks.fetchGamingGameDetails).not.toHaveBeenCalled();

		await user.click(screen.getByRole("button", { name: "Show details" }));
		expect(await screen.findByText("A puzzle game.")).toBeInTheDocument();
		expect(mocks.fetchGamingGameDetails).toHaveBeenCalledWith("400");
		expect(screen.getByText("Action")).toBeInTheDocument();
		expect(screen.getByText("$4.99 (−50%)")).toBeInTheDocument();
		expect(screen.getByText("90")).toBeInTheDocument();
		// No invented audio-less screenshot section when Steam returned none.
		expect(screen.queryByText("Screenshots")).not.toBeInTheDocument();
	});

	it("explains when Steam does not return details", async () => {
		const user = userEvent.setup();
		mocks.fetchGamingGameDetails.mockResolvedValue(null);
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));
		expect(
			await screen.findByText(/Steam details are unavailable/),
		).toBeInTheDocument();
	});
});
