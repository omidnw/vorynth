import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import i18n from "@/i18n";
import { FollowingNav } from "@/features/gaming/FollowingNav.js";
import type { GamingGame, GamingGameMeta } from "@vorynth/types";

const mocks = vi.hoisted(() => ({
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
}));

vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
}));

/** Stand-in for the engine's app_settings store (echoes every write). */
let serverSettings: Record<string, unknown> = {};

function game(appId: string, title: string, favorite: boolean): GamingGame {
	return {
		provider: "steam",
		appId,
		title,
		publisher: "Studio",
		developer: "Studio",
		storeUrl: `https://store.steampowered.com/app/${appId}/`,
		artworkUrl: null,
		artworkCached: false,
		releaseDate: null,
		favorite,
		followedAt: 1,
		lastRefreshedAt: 2,
		lastError: null,
		noteCount: 1,
	};
}

function withPublisher(game: GamingGame, publisher: string): GamingGame {
	const meta: GamingGameMeta = {
		type: "game",
		releaseDate: null,
		developers: ["Studio"],
		publishers: [publisher],
		genres: ["Action"],
		features: [],
		platforms: { windows: true, mac: false, linux: false },
		free: false,
		price: "$10",
		languages: ["English"],
	};
	return { ...game, meta };
}

const ALPHA = game("100", "Alpha", false);
const BETA = game("200", "Beta", true);

function renderNav(
	games: GamingGame[],
	onFavorite = vi.fn(),
	onSelect = vi.fn(),
	stored?: Record<string, unknown>,
) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	if (stored) {
		queryClient.setQueryData(["app-settings"], {
			"gaming.ui": stored,
		});
	}
	render(
		<QueryClientProvider client={queryClient}>
			<FollowingNav
				games={games}
				isLoading={false}
				isError={false}
				selected={null}
				ownedIds={new Set()}
				mode="public"
				onSelect={onSelect}
				onUnfollow={vi.fn()}
				onSearchInSteam={vi.fn()}
				onFetchArtwork={vi.fn()}
				fetchingArtworkAppId={null}
				artworkErrorAppId={null}
				onRetry={vi.fn()}
				onFindGame={vi.fn()}
				onFavorite={onFavorite}
				favoritePendingId={null}
				canLaunchSteam={false}
			/>
		</QueryClientProvider>,
	);
	return { onFavorite, onSelect };
}

describe("FollowingNav favorites", () => {
	beforeEach(async () => {
		await i18n.changeLanguage("en");
		serverSettings = {};
		mocks.fetchSettings.mockReset();
		mocks.patchSettings.mockReset();
		mocks.fetchSettings.mockImplementation(async () => serverSettings);
		mocks.patchSettings.mockImplementation(
			async (patch: Record<string, unknown>) => {
				serverSettings = { ...serverSettings, ...patch };
				return serverSettings;
			},
		);
	});

	it("lists pinned games and toggles the star on a card", async () => {
		const user = userEvent.setup();
		cleanup();
		const { onFavorite } = renderNav([ALPHA, BETA]);

		expect(
			screen.getByRole("heading", { name: /Favorites/ }),
		).toBeInTheDocument();
		// The pinned strip lists only the favorite game.
		expect(screen.getByRole("button", { name: "Beta" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Alpha" })).toBeNull();

		await user.click(
			screen.getByRole("button", { name: "Add Alpha to favorites" }),
		);
		expect(onFavorite).toHaveBeenCalledWith(ALPHA, true);

		await user.click(
			screen.getByRole("button", { name: "Remove Beta from favorites" }),
		);
		expect(onFavorite).toHaveBeenCalledWith(BETA, false);
	});

	it("filters the list down to favorites", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([ALPHA, BETA]);
		expect(
			screen.getByRole("button", { name: "Notes for Alpha" }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: /Favorites only/ }));

		expect(
			screen.queryByRole("button", { name: "Notes for Alpha" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Notes for Beta" }),
		).toBeInTheDocument();
	});

	it("explains the empty favorites section", () => {
		cleanup();
		renderNav([ALPHA]);
		expect(screen.getByText(/No favorites yet/)).toBeInTheDocument();
	});

	it("restores the remembered sort, filters and Favorites-only choice", async () => {
		cleanup();
		renderNav([ALPHA, BETA], vi.fn(), vi.fn(), {
			following: {
				sort: "title-desc",
				filters: {
					type: "",
					genre: "",
					feature: "",
					developer: "",
					publisher: "",
					platform: "",
					price: "",
					language: "",
					release: "",
				},
				favoritesOnly: true,
			},
		});

		expect(
			await screen.findByRole("button", {
				name: /Favorites only/,
				pressed: true,
			}),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Notes for Alpha" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Notes for Beta" }),
		).toBeInTheDocument();
	});

	it("splits comma-joined publishers into list options and matches partial names", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([
			withPublisher(game("300", "Two K", false), "2K, Aspyr (Mac)"),
			withPublisher(game("400", "Two K Games", false), "2K Games"),
			withPublisher(game("500", "Ubisoft Title", false), "Ubisoft"),
		]);

		await user.click(screen.getByRole("button", { name: "Filters" }));
		await user.click(screen.getByRole("button", { name: "Publisher" }));
		const list = await screen.findByRole("listbox");
		// A comma-joined publisher becomes separate options.
		expect(
			within(list).getByRole("button", { name: "2K" }),
		).toBeInTheDocument();
		expect(
			within(list).getByRole("button", { name: "Aspyr (Mac)" }),
		).toBeInTheDocument();

		await user.click(within(list).getByRole("button", { name: "2K" }));

		expect(
			screen.getByRole("button", { name: "Notes for Two K" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Notes for Two K Games" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Notes for Ubisoft Title" }),
		).toBeNull();
	});

	it("shows every match for an active filter instead of paging", async () => {
		const user = userEvent.setup();
		cleanup();
		const games = Array.from({ length: 12 }, (_, index) =>
			withPublisher(
				game(`${600 + index}`, `Game ${index + 1}`, false),
				"2K Games",
			),
		);
		renderNav([
			...games,
			withPublisher(game("900", "Ubisoft Title", false), "Ubisoft"),
		]);

		await user.click(screen.getByRole("button", { name: "Filters" }));
		await user.click(screen.getByRole("button", { name: "Publisher" }));
		await user.click(
			within(await screen.findByRole("listbox")).getByRole("button", {
				name: "2K Games",
			}),
		);

		expect(
			screen.getAllByRole("button", { name: /Notes for Game/ }),
		).toHaveLength(12);
		expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
	});

	it("finds games by publisher from the main search", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([
			withPublisher(game("300", "Civ V", false), "2K"),
			withPublisher(game("400", "Ubisoft Title", false), "Ubisoft"),
		]);

		await user.type(
			screen.getByRole("textbox", { name: /publisher or developer/ }),
			"2k",
		);

		expect(
			screen.getByRole("button", { name: "Notes for Civ V" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Notes for Ubisoft Title" }),
		).toBeNull();
	});

	it("filters to a favorite from its chip and toggles the filter off", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([ALPHA, BETA]);

		const chip = screen.getByRole("button", { name: "Beta" });
		await user.click(chip);
		expect(
			screen.queryByRole("button", { name: "Notes for Alpha" }),
		).toBeNull();
		expect(
			screen.getByRole("button", { name: "Notes for Beta" }),
		).toBeInTheDocument();
		expect(chip).toHaveAttribute("aria-pressed", "true");

		await user.click(chip);
		expect(
			screen.getByRole("button", { name: "Notes for Alpha" }),
		).toBeInTheDocument();
		expect(chip).toHaveAttribute("aria-pressed", "false");
		// The cleared filter is persisted; a select+clear pair can never leave the
		// previous favorite behind (out-of-order settings writes).
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenLastCalledWith({
				"gaming.ui": expect.objectContaining({
					following: expect.objectContaining({ favoriteGameIds: [] }),
				}),
			}),
		);
	});

	it("keeps several favorites selected together and remembers them (v1.8.6)", async () => {
		const user = userEvent.setup();
		cleanup();
		const GAMMA = game("300", "Gamma", true);
		renderNav([ALPHA, BETA, GAMMA]);

		const beta = screen.getByRole("button", { name: "Beta" });
		const gamma = screen.getByRole("button", { name: "Gamma" });
		await user.click(beta);
		await user.click(gamma);

		expect(beta).toHaveAttribute("aria-pressed", "true");
		expect(gamma).toHaveAttribute("aria-pressed", "true");
		expect(
			screen.getByRole("button", { name: "Notes for Beta" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Notes for Gamma" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Notes for Alpha" }),
		).toBeNull();
		// The tip explains the multi-select mode.
		expect(screen.getByText("Select several favorites")).toBeInTheDocument();
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenLastCalledWith({
				"gaming.ui": expect.objectContaining({
					following: expect.objectContaining({
						favoriteGameIds: ["200", "300"],
					}),
				}),
			}),
		);
	});

	it("restores several selected favorites from settings", () => {
		cleanup();
		renderNav([ALPHA, BETA], vi.fn(), vi.fn(), {
			following: { favoriteGameIds: ["200"] },
		});
		expect(screen.getByRole("button", { name: "Beta" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(
			screen.queryByRole("button", { name: "Notes for Alpha" }),
		).toBeNull();
	});

	it("migrates a legacy single favorite selection", () => {
		cleanup();
		renderNav([ALPHA, BETA], vi.fn(), vi.fn(), {
			following: { favoriteGameId: "200" },
		});
		expect(screen.getByRole("button", { name: "Beta" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
	});

	it("clears the selected favorite with Clear filters", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([ALPHA, BETA]);

		await user.click(screen.getByRole("button", { name: "Beta" }));
		// The favorite counts as an active filter, so Clear filters is available.
		expect(screen.getByText("1 active")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Clear filters" }));

		expect(
			screen.getByRole("button", { name: "Notes for Alpha" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Notes for Beta" }),
		).toBeInTheDocument();
	});

	it("persists a filter choice until it is cleared", async () => {
		const user = userEvent.setup();
		cleanup();
		renderNav([ALPHA, BETA]);

		await user.click(screen.getByRole("button", { name: /Favorites only/ }));
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"gaming.ui": expect.objectContaining({
					following: expect.objectContaining({ favoritesOnly: true }),
				}),
			}),
		);
	});
});
