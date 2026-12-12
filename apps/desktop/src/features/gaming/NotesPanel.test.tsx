import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/i18n";
import { NotesPanel } from "@/features/gaming/NotesPanel.js";
import type { GamingGame } from "@vorynth/types";

/**
 * Notes header artwork (v1.8.6) — the small game image next to "Notes for …"
 * opens the same preview as other media, fitted instead of cropped, and it is
 * never offered as a patch-note image to save.
 */

vi.mock("@/features/gaming/GameDetailsPanel.js", () => ({
	GameDetailsPanel: () => null,
}));
vi.mock("@/features/gaming/GamingIntelligencePanel.js", () => ({
	GamingIntelligencePanel: () => null,
}));
vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: vi.fn(async () => ({})),
	patchSettings: vi.fn(async () => ({})),
}));
vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingImages: vi.fn(async () => []),
	saveGamingImage: vi.fn(),
	deleteGamingImage: vi.fn(),
}));

const GAME: GamingGame = {
	provider: "steam",
	appId: "400",
	title: "Portal",
	publisher: "Valve",
	developer: "Valve",
	storeUrl: "https://store.steampowered.com/app/400/",
	artworkUrl:
		"https://cdn.cloudflare.steamstatic.com/steam/apps/400/header.jpg",
	artworkCached: false,
	favorite: true,
	releaseDate: "10 Oct, 2007",
	followedAt: 1,
	lastRefreshedAt: 2,
	lastError: null,
	noteCount: 0,
};

function renderPanel() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<NotesPanel
				game={GAME}
				notes={{
					appId: "400",
					title: "Portal",
					notes: [],
					lastRefreshedAt: Date.UTC(2026, 11, 8),
					stale: false,
					error: null,
				}}
				isLoading={false}
				isError={false}
				isRefreshing={false}
				filter="all"
				onFilter={vi.fn()}
				onRefresh={vi.fn()}
				onRetry={vi.fn()}
				onFindGame={vi.fn()}
				mode="public"
			/>
		</QueryClientProvider>,
	);
}

describe("NotesPanel header artwork", () => {
	it("opens a fitted preview with Download, without note saving", async () => {
		const user = userEvent.setup();
		renderPanel();

		const artwork = await screen.findByRole("button", {
			name: "Preview image from Portal",
		});
		await user.click(artwork);

		const dialog = await screen.findByRole("dialog", { name: "Game artwork" });
		expect(
			within(dialog).getByRole("button", { name: "Download" }),
		).toBeInTheDocument();
		expect(
			within(dialog).queryByRole("button", { name: "Save to Vorynth" }),
		).not.toBeInTheDocument();
	});
});
