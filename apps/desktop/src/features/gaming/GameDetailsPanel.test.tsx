import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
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
	fetchGamingGamePrice: vi.fn(),
	fetchGamingImages: vi.fn(),
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingGameDetails: mocks.fetchGamingGameDetails,
	fetchGamingGamePrice: mocks.fetchGamingGamePrice,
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
	movies: [
		{
			name: "Trailer",
			thumbnail: null,
			hls: "https://video.akamai.steamstatic.com/trailer/hls_264_master.m3u8",
		},
	],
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
	mocks.fetchGamingGamePrice.mockImplementation(
		(_appId: string, region: string) =>
			Promise.resolve({
				appId: "400",
				region,
				currency: "USD",
				initial: 499,
				initialFormatted: null,
				final: 499,
				discountPercent: 0,
				formatted: "$4.99",
				isFree: false,
				available: true,
				fetchedAt: Date.UTC(2026, 11, 7),
			}),
	);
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

	it("shows the base price and fills regional prices (v1.8.6)", async () => {
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		expect(await screen.findByText("Prices by region")).toBeInTheDocument();
		expect(await screen.findByText("Germany")).toBeInTheDocument();
		expect(mocks.fetchGamingGamePrice).toHaveBeenCalledWith("400", "DE");
		expect(screen.getByText("$4.99 (−50%)")).toBeInTheDocument();
	});

	it("uses the saved price region and explains it with a tooltip (v1.8.6)", async () => {
		mocks.fetchSettings.mockResolvedValue({ "gaming.priceRegion": "DE" });
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		expect(
			await screen.findByRole("button", {
				name: "About the price and region",
			}),
		).toBeInTheDocument();
		expect(await screen.findByText("Your region")).toBeInTheDocument();
		expect(mocks.fetchGamingGamePrice).toHaveBeenCalledWith("400", "DE");
	});

	it("shows readable age ratings and a help icon for every field (v1.8.6)", async () => {
		mocks.fetchGamingGameDetails.mockResolvedValue({
			...DETAILS,
			requiredAge: 16,
			ratings: [
				{ board: "usk", rating: "12" },
				{ board: "dejus", rating: "14" },
				{ board: "steam_germany", rating: "16" },
			],
		});
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		// Raw Steam board keys become board · country · age.
		expect(await screen.findByText("USK · Germany · 12+")).toBeInTheDocument();
		expect(screen.getByText("DEJUS · Brazil · 14+")).toBeInTheDocument();
		expect(screen.getByText("Steam Germany · 16+")).toBeInTheDocument();

		// Each field label carries a ? that explains what it means.
		const help = screen.getByRole("button", { name: "About Age rating" });
		await user.hover(help);
		expect((await screen.findByRole("tooltip")).textContent).toMatch(
			/required age/i,
		);
		expect(
			screen.getByRole("button", { name: "About Age ratings" }),
		).toBeInTheDocument();
	});

	it("shows About images, GIFs and videos in place with preview and save (v1.8.6)", async () => {
		mocks.fetchGamingGameDetails.mockResolvedValue({
			...DETAILS,
			aboutTheGame: "Intro\n\nAfter.",
			detailedDescription: "Intro\n\nAfter.",
			descriptionBlocks: [
				{ type: "text", text: "Intro" },
				{
					type: "image",
					url: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/400/extras/a.gif",
				},
				{ type: "text", text: "After." },
				{
					type: "video",
					mp4: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/400/extras/v.mp4",
					webm: null,
					poster: null,
				},
			],
		});
		const user = userEvent.setup();
		const { container } = renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));
		await user.click(await screen.findByText("About this game"));

		// Text and media stay in their original order.
		const aboutTexts = screen
			.getAllByText(/^(Intro|After\.)$/)
			.map((element) => element.textContent);
		expect(aboutTexts).toEqual(["Intro", "After."]);
		const aboutImage = await screen.findByRole("button", {
			name: "Preview image from Portal",
		});
		expect(
			container.querySelector("#gaming-game-details video"),
		).toHaveAttribute("src", expect.stringContaining("v.mp4"));

		// Images/GIFs open the preview with Download.
		await user.click(aboutImage);
		const imageDialog = await screen.findByRole("dialog", {
			name: "About this game",
		});
		expect(
			within(imageDialog).getByRole("button", { name: "Download" }),
		).toBeInTheDocument();
		await user.click(
			within(imageDialog).getByRole("button", { name: "Close image" }),
		);

		// Looping clips open the trailer player, which can save the direct file.
		await user.click(
			screen.getByRole("button", { name: "Play video: Portal" }),
		);
		const videoDialog = await screen.findByRole("dialog", { name: "Video" });
		expect(
			within(videoDialog).getByRole("button", { name: "Download" }),
		).toBeInTheDocument();
		expect(
			within(videoDialog).getByRole("button", { name: "Play" }),
		).toBeInTheDocument();
	});

	it("opens the hero artwork in the preview with Download (v1.8.6)", async () => {
		mocks.fetchGamingGameDetails.mockResolvedValue({
			...DETAILS,
			backgroundImage:
				"https://cdn.cloudflare.steamstatic.com/steam/apps/400/header.jpg",
		});
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		await user.click(
			await screen.findByRole("button", {
				name: "Preview image from Portal",
			}),
		);
		const dialog = await screen.findByRole("dialog", { name: "Game artwork" });
		expect(
			within(dialog).getByRole("button", { name: "Download" }),
		).toBeInTheDocument();
	});

	it("opens a screenshot in the preview with Download, without note saving (v1.8.6)", async () => {
		mocks.fetchGamingGameDetails.mockResolvedValue({
			...DETAILS,
			screenshots: [
				"https://cdn.cloudflare.steamstatic.com/steam/apps/400/ss_1.jpg",
			],
		});
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		await user.click(
			await screen.findByRole("button", {
				name: "Preview screenshot from Portal",
			}),
		);
		const dialog = await screen.findByRole("dialog", { name: "Screenshots" });
		expect(
			within(dialog).getByRole("button", { name: "Download" }),
		).toBeInTheDocument();
		expect(
			within(dialog).queryByRole("button", { name: "Save to Vorynth" }),
		).not.toBeInTheDocument();
	});

	it("opens an HLS trailer in the video preview and explains stream-only saving (v1.8.6)", async () => {
		const user = userEvent.setup();
		renderPanel();
		await user.click(screen.getByRole("button", { name: "Show details" }));

		const play = await screen.findByRole("button", {
			name: /Play video: Trailer/,
		});
		await user.click(play);

		const dialog = await screen.findByRole("dialog", { name: "Trailer" });
		expect(dialog).toBeInTheDocument();
		expect(dialog.querySelector("video")?.getAttribute("src")).toContain(
			"m3u8",
		);
		expect(screen.getByText(/adaptive stream/i)).toBeInTheDocument();
	});
});
