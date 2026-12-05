import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import "@/i18n";
import { GamingImagesPage } from "@/pages/GamingImagesPage.js";
import type { GamingSavedImage } from "@vorynth/types";

const mocks = vi.hoisted(() => ({
	fetchGamingImages: vi.fn(),
	deleteGamingImage: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingImages: mocks.fetchGamingImages,
	deleteGamingImage: mocks.deleteGamingImage,
}));
vi.mock("@/features/gaming/use-gaming-artwork.js", () => ({
	useGamingArtwork: () => null,
}));

const SAVED: GamingSavedImage = {
	id: "steam:gid-1:abc",
	appId: "730",
	noteId: "steam:gid-1",
	gameTitle: "Counter-Strike 2",
	noteTitle: "Counter-Strike 2 Update",
	noteUrl: "https://store.steampowered.com/news/app/730/view/gid-1",
	sourceUrl: "https://clan.fastly.steamstatic.com/images/1/a.png",
	contentType: "image/png",
	bytes: 10,
	savedAt: Date.UTC(2026, 0, 2),
	fileUrl: "/gaming/images/steam%3Agid-1%3Aabc/file",
};

function LocationView() {
	const location = useLocation();
	return <p>{`${location.pathname}${location.search}`}</p>;
}

function renderPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={["/gaming/images"]}>
				<Routes>
					<Route path="/gaming/images" element={<GamingImagesPage />} />
					<Route path="/gaming" element={<LocationView />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	mocks.fetchGamingImages.mockResolvedValue([SAVED]);
	mocks.deleteGamingImage.mockResolvedValue({ removed: true });
});

afterEach(cleanup);

describe("GamingImagesPage", () => {
	it("lists a saved image with its source and jumps to the patch note", async () => {
		const user = userEvent.setup();
		renderPage();

		expect(await screen.findByText("Counter-Strike 2")).toBeInTheDocument();
		expect(screen.getByText("Counter-Strike 2 Update")).toBeInTheDocument();
		expect(screen.getByText("1 saved images")).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Open the patch note" }),
		);
		const location = await screen.findByText(/^\/gaming\?/);
		expect(location.textContent).toContain("game=730");
		expect(location.textContent).toContain("note=steam%3Agid-1");
		expect(location.textContent).toContain("image=https%3A%2F%2Fclan.fastly.");
	});

	it("shows an empty state when nothing is saved", async () => {
		mocks.fetchGamingImages.mockResolvedValue([]);
		renderPage();
		expect(await screen.findByText("No saved images")).toBeInTheDocument();
	});

	it("removes a saved image after confirmation", async () => {
		const user = userEvent.setup();
		renderPage();

		await user.click(
			await screen.findByRole("button", { name: "Remove image" }),
		);
		const dialog = screen.getByRole("alertdialog");
		expect(
			within(dialog).getByText("Remove this saved image?"),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Remove image" }),
		);
		expect(mocks.deleteGamingImage).toHaveBeenCalledWith(SAVED.id);
	});
});
