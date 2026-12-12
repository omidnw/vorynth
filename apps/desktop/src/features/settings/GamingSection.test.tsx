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
import { MemoryRouter } from "react-router-dom";
import "@/i18n";
import { GamingSection } from "@/features/settings/GamingSection.js";
import type { GamingStatus } from "@vorynth/types";

/**
 * Gaming settings (v1.8.4) — the plugin ships ON, is switched in ordinary
 * Settings (no Developer Mode), persists the opt-out, and exposes the bounded
 * cache controls. Selectors are roles/names only.
 */

const mocks = vi.hoisted(() => ({
	fetchPlugins: vi.fn(),
	patchPlugin: vi.fn(),
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
	fetchGamingStatus: vi.fn(),
	clearGamingCache: vi.fn(),
	fetchSteamStatus: vi.fn(),
	enableSteamMode: vi.fn(),
	disableSteamMode: vi.fn(),
	fetchSteamLibrary: vi.fn(),
	unfollowAllGamingGames: vi.fn(),
	deleteGamingData: vi.fn(),
}));

vi.mock("@/features/plugins/plugins-api.js", () => ({
	fetchPlugins: mocks.fetchPlugins,
	patchPlugin: mocks.patchPlugin,
}));
vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
}));
vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingStatus: mocks.fetchGamingStatus,
	clearGamingCache: mocks.clearGamingCache,
	fetchSteamStatus: mocks.fetchSteamStatus,
	enableSteamMode: mocks.enableSteamMode,
	disableSteamMode: mocks.disableSteamMode,
	fetchSteamLibrary: mocks.fetchSteamLibrary,
	unfollowAllGamingGames: mocks.unfollowAllGamingGames,
	deleteGamingData: mocks.deleteGamingData,
}));

const STATUS: GamingStatus = {
	enabled: true,
	provider: "steam",
	attribution: "Steam (Valve)",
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
	cache: { games: 2, notes: 14, artworkFiles: 2, artworkBytes: 2048 },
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

function renderSection(initialEntry = "/settings") {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={[initialEntry]}>
				<GamingSection />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	mocks.fetchPlugins.mockResolvedValue([
		{ id: "gaming", effectiveEnabled: true, enabled: true },
	]);
	mocks.patchPlugin.mockResolvedValue({ id: "gaming", enabled: false });
	mocks.fetchSettings.mockResolvedValue({});
	mocks.patchSettings.mockResolvedValue({});
	mocks.fetchGamingStatus.mockResolvedValue(STATUS);
	mocks.clearGamingCache.mockResolvedValue(STATUS.cache);
	mocks.fetchSteamStatus.mockResolvedValue({
		detected: true,
		optedIn: false,
		mode: "public",
		libraries: 0,
		apps: 0,
		scannedAt: null,
	});
	mocks.enableSteamMode.mockResolvedValue({
		detected: true,
		optedIn: true,
		mode: "local",
		libraries: 1,
		apps: 2,
		scannedAt: 1,
	});
	mocks.disableSteamMode.mockResolvedValue({
		detected: true,
		optedIn: false,
		mode: "public",
		libraries: 0,
		apps: 0,
		scannedAt: null,
	});
	mocks.fetchSteamLibrary.mockResolvedValue([]);
	mocks.unfollowAllGamingGames.mockResolvedValue({ removed: 2 });
	mocks.deleteGamingData.mockResolvedValue({
		target: "history",
		removed: {
			games: 0,
			notes: 0,
			artwork: 0,
			images: 0,
			history: 3,
			owned: 0,
		},
	});
});

describe("GamingSection — plugin toggle", () => {
	it("is ON by default and persists the opt-out through the plugin registry", async () => {
		const user = userEvent.setup();
		renderSection();
		const toggle = await screen.findByRole("switch", { name: "Show Gaming" });
		await waitFor(() => expect(toggle).toBeChecked());
		await user.click(toggle);
		expect(mocks.patchPlugin).toHaveBeenCalledWith("gaming", {
			enabled: false,
		});
	});

	it("hides feature toggles and explains what stays cached when disabled", async () => {
		mocks.fetchPlugins.mockResolvedValue([
			{ id: "gaming", effectiveEnabled: false, enabled: false },
		]);
		renderSection();
		expect(
			await screen.findByText(/Gaming is off\. Its page and sidebar entry/),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("switch", { name: "Refresh in the background" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("switch", {
				name: "Find games by title (Wikidata)",
			}),
		).not.toBeInTheDocument();
		// Cache stats still show, so the user knows what remains on disk.
		expect(
			await screen.findByText(/2 games · 14 notes · 2 images/),
		).toBeInTheDocument();
	});
});

describe("GamingSection — optional local Steam mode", () => {
	it("offers opt-in when Steam is detected and keeps sign-in inside Steam", async () => {
		const user = userEvent.setup();
		renderSection();
		const use = await screen.findByRole("button", {
			name: "Use Steam on this device",
		});
		expect(
			screen.getByText(/Vorynth does not detect or control it/),
		).toBeInTheDocument();
		await user.click(use);
		expect(mocks.enableSteamMode).toHaveBeenCalledTimes(1);
	});

	it("suggests installing Steam when it is missing", async () => {
		mocks.fetchSteamStatus.mockResolvedValue({
			detected: false,
			optedIn: false,
			mode: "public",
			libraries: 0,
			apps: 0,
			scannedAt: null,
		});
		renderSection();
		expect(
			await screen.findByText(/Install Steam, sign in there if needed/),
		).toBeInTheDocument();
		const link = screen.getByRole("link", {
			name: /Open Steam's install page/,
		});
		expect(link).toHaveAttribute(
			"href",
			"https://store.steampowered.com/about/",
		);
		expect(
			screen.queryByRole("button", { name: "Use Steam on this device" }),
		).not.toBeInTheDocument();
	});

	it("shows local mode, hides title search, and disconnects explicitly", async () => {
		const user = userEvent.setup();
		const local = {
			detected: true,
			optedIn: true,
			mode: "local" as const,
			libraries: 2,
			apps: 12,
			scannedAt: 1,
		};
		mocks.fetchSteamStatus.mockResolvedValue(local);
		renderSection();
		expect(
			await screen.findByText("Using this device's Steam library"),
		).toBeInTheDocument();
		expect(
			screen.getByText("12 installed games in 2 libraries"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("switch", { name: "Find games by title (Wikidata)" }),
		).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Disconnect Steam" }));
		const dialog = screen.getByRole("alertdialog");
		expect(within(dialog).getByText("Disconnect Steam?")).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Disconnect Steam" }),
		);
		await waitFor(() =>
			expect(mocks.disableSteamMode).toHaveBeenCalledTimes(1),
		);
	});
});

describe("GamingSection — account boundary", () => {
	it("does not offer a Steam account Connect control (auth is not supported)", async () => {
		renderSection();
		await screen.findByRole("switch", { name: "Show Gaming" });
		expect(
			screen.queryByRole("button", { name: /Connect Steam/i }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByText(/Connect (your )?Steam account/i),
		).not.toBeInTheDocument();
	});

	it("fails closed with a desktop-only notice when the capability is unavailable", async () => {
		mocks.fetchSteamStatus.mockRejectedValueOnce(new Error("403"));
		renderSection();
		expect(
			await screen.findByText(
				"Local Steam controls are available in the Vorynth desktop app.",
			),
		).toBeInTheDocument();
	});
});

describe("GamingSection — deep-link focus", () => {
	it("scrolls and keyboard-focuses the exact local Steam card, including remounts", async () => {
		const scroll = vi.fn();
		const original = HTMLElement.prototype.scrollIntoView;
		HTMLElement.prototype.scrollIntoView = scroll;
		try {
			const first = renderSection("/settings?section=gaming-local-steam");
			await waitFor(() =>
				expect(document.activeElement?.id).toBe("gaming-local-steam"),
			);
			expect(scroll).toHaveBeenCalled();
			const card = screen.getByRole("region", {
				name: "Steam on this device",
			});
			expect(card).toHaveClass("ring-2");
			first.unmount();

			// Repeat navigation/mount starts a fresh focus + visible ring.
			const second = renderSection("/settings?section=gaming-local-steam");
			await waitFor(() =>
				expect(document.activeElement?.id).toBe("gaming-local-steam"),
			);
			second.unmount();
		} finally {
			HTMLElement.prototype.scrollIntoView = original;
		}
	});

	it("waits for a late-mounting target before focusing", async () => {
		mocks.fetchPlugins.mockReturnValue(
			new Promise((resolve) =>
				setTimeout(
					() => resolve([{ id: "gaming", effectiveEnabled: true }]),
					120,
				),
			),
		);
		renderSection("/settings?section=gaming-local-steam");
		await waitFor(
			() => expect(document.activeElement?.id).toBe("gaming-local-steam"),
			{ timeout: 3000 },
		);
	});
});

describe("GamingSection — bounded cache", () => {
	it("shows the footprint + retention and clears only after confirmation", async () => {
		const user = userEvent.setup();
		renderSection();
		expect(
			await screen.findByText(/Notes are kept for 90 days/),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Clear cache" }));
		const dialog = screen.getByRole("alertdialog");
		expect(
			within(dialog).getByText("Clear the Gaming cache?"),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Clear cache" }),
		);
		await waitFor(() =>
			expect(mocks.clearGamingCache).toHaveBeenCalledTimes(1),
		);
	});
});

describe("GamingSection — data cleanup (v1.8.5)", () => {
	it("confirms before unfollowing every game", async () => {
		const user = userEvent.setup();
		renderSection();
		await user.click(
			await screen.findByRole("button", { name: "Unfollow all games" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		expect(dialog).toHaveTextContent(/All followed games/);
		await user.click(
			within(dialog).getByRole("button", { name: "Unfollow all games" }),
		);
		await waitFor(() =>
			expect(mocks.unfollowAllGamingGames).toHaveBeenCalledTimes(1),
		);
	});

	it("deletes one data category only after confirmation", async () => {
		const user = userEvent.setup();
		renderSection();
		await user.click(
			await screen.findByRole("button", { name: "Delete analysis history" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Delete" }));
		await waitFor(() =>
			expect(mocks.deleteGamingData).toHaveBeenCalledWith("history"),
		);
		expect(
			await screen.findByText(/Deleted\. The Gaming data/),
		).toBeInTheDocument();
	});
});

describe("GamingSection — price region (v1.8.6)", () => {
	it("saves the selected price region", async () => {
		const user = userEvent.setup();
		renderSection();
		await user.click(
			await screen.findByRole("button", { name: "Price region" }),
		);
		await user.click(screen.getByRole("button", { name: /Germany/ }));
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"gaming.priceRegion": "DE",
			}),
		);
	});
});
