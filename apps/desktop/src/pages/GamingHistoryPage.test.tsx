import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import "@/i18n";
import { GamingHistoryPage } from "@/pages/GamingHistoryPage.js";
import { GamingHistoryDetailPage } from "@/pages/GamingHistoryDetailPage.js";
import type {
	GamingIntelligenceListItem,
	GamingIntelligenceRecord,
	GamingPatchSnapshot,
} from "@vorynth/types";

const mocks = vi.hoisted(() => ({
	fetchGamingHistory: vi.fn(),
	fetchGamingHistoryEntry: vi.fn(),
	startGamingIntelligenceJob: vi.fn(),
	fetchJob: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingHistory: mocks.fetchGamingHistory,
	fetchGamingHistoryEntry: mocks.fetchGamingHistoryEntry,
	startGamingIntelligenceJob: mocks.startGamingIntelligenceJob,
}));

vi.mock("@/features/jobs/jobs-api.js", () => ({
	fetchJob: mocks.fetchJob,
}));

const LATEST: GamingPatchSnapshot = {
	id: "steam:gid-3",
	title: "Muse Dash 3.2",
	url: "https://store.steampowered.com/news/app/774171/view/3",
	publishedAt: Date.UTC(2026, 2, 1),
	sourceLabel: "Community Announcements",
	kind: "patch",
	contentText: "Damage increased from 20 to 24.",
	contentHash: "hash-3",
	role: "latest",
};
const EARLIER: GamingPatchSnapshot = {
	...LATEST,
	id: "steam:gid-2",
	title: "Muse Dash 3.1",
	url: "https://store.steampowered.com/news/app/774171/view/2",
	publishedAt: Date.UTC(2026, 1, 1),
	contentText: "Damage was 18.",
	contentHash: "hash-2",
	role: "baseline",
};

const LIST_ITEM: GamingIntelligenceListItem = {
	id: "record-compare",
	kind: "compare",
	provider: "steam",
	providerAppId: "774171",
	gameTitle: "Muse Dash",
	language: "en",
	headline: "Damage is up [1][2].",
	latest: LATEST,
	baseline: EARLIER,
	tokensUsed: 30,
	createdAt: Date.UTC(2026, 2, 2),
};

const RECORD: GamingIntelligenceRecord = {
	...LIST_ITEM,
	sourcePlugin: "gaming",
	inputHash: "hash-record",
	payload: {
		kind: "compare",
		headline: "Damage is up [1][2].",
		summary: "Damage rose from 18 to 24 [1][2].",
		points: [{ text: "Damage is 24 [1].", evidence: "fact", citations: [1] }],
		changes: [
			{
				metric: "Damage",
				before: "18",
				after: "24",
				unit: "damage",
				direction: "buff",
				evidence: "fact",
				delta: "+6",
				deltaPercent: 33.3,
				text: "Damage rose from 18 to 24 [1][2].",
				citations: [1, 2],
			},
		],
		implications: [],
		fixes: [],
		citations: [
			{
				n: 1,
				noteId: LATEST.id,
				title: LATEST.title,
				url: LATEST.url,
				publishedAt: LATEST.publishedAt,
				sourceLabel: LATEST.sourceLabel,
				kind: "patch",
				role: "latest",
				anchor: {
					quote: "Damage increased from 20 to 24.",
					contentHash: LATEST.contentHash,
					occurrence: 0,
					before: "",
					after: "",
				},
			},
			{
				n: 2,
				noteId: EARLIER.id,
				title: EARLIER.title,
				url: EARLIER.url,
				publishedAt: EARLIER.publishedAt,
				sourceLabel: EARLIER.sourceLabel,
				kind: "patch",
				role: "baseline",
				anchor: {
					quote: "Damage was 18.",
					contentHash: EARLIER.contentHash,
					occurrence: 0,
					before: "",
					after: "",
				},
			},
		],
		sources: [LATEST, EARLIER],
		comparison: {
			latestNoteId: LATEST.id,
			baselineNoteId: EARLIER.id,
			latestPublishedAt: LATEST.publishedAt,
			baselinePublishedAt: EARLIER.publishedAt,
		},
		language: "en",
		generatedAt: Date.UTC(2026, 2, 2),
		aiGenerated: true,
	},
	updatedAt: Date.UTC(2026, 2, 2),
};

function renderHistory() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={["/gaming/history"]}>
				<Routes>
					<Route path="/gaming/history" element={<GamingHistoryPage />} />
					<Route path="/gaming" element={<div>gaming page</div>} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

function LocationCapture() {
	const location = useLocation();
	return (
		<output aria-label="Location">
			{location.pathname}
			{location.search}
		</output>
	);
}

function renderDetail(id: string) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={[`/gaming/history/${id}`]}>
				<Routes>
					<Route
						path="/gaming/history/:id"
						element={<GamingHistoryDetailPage />}
					/>
					<Route path="/gaming" element={<LocationCapture />} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	mocks.fetchGamingHistory.mockResolvedValue({
		items: [LIST_ITEM],
		providers: ["steam"],
		kinds: ["brief", "summary", "compare"],
	});
	mocks.fetchGamingHistoryEntry.mockResolvedValue(RECORD);
	mocks.startGamingIntelligenceJob.mockResolvedValue({
		id: "job-regenerate",
		kind: "gaming",
		label: "Gaming comparison",
		status: "queued",
		progress: { message: "Reading cached notes…", fraction: 0.1 },
		startedAt: new Date().toISOString(),
		finishedAt: null,
		durationMs: null,
		error: null,
		result: null,
	});
	mocks.fetchJob.mockResolvedValue({
		id: "job-regenerate",
		kind: "gaming",
		label: "Gaming comparison",
		status: "done",
		progress: { message: "Done", fraction: 1 },
		startedAt: new Date().toISOString(),
		finishedAt: new Date().toISOString(),
		durationMs: 10,
		error: null,
		result: { recordId: "record-regenerated" },
	});
});

describe("GamingHistoryPage", () => {
	it("lists stored Gaming records and filters by type", async () => {
		const user = userEvent.setup();
		renderHistory();
		expect((await screen.findAllByText(/Muse Dash/)).length).toBeGreaterThan(0);
		expect(screen.getByText(/Damage is up/)).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Type" }));
		await user.click(await screen.findByRole("button", { name: "Compare" }));
		await waitFor(() =>
			expect(mocks.fetchGamingHistory).toHaveBeenLastCalledWith({
				game: "",
				provider: "",
				kind: "compare",
			}),
		);
	});

	it("shows an empty state with a working path back to Gaming", async () => {
		mocks.fetchGamingHistory.mockResolvedValue({
			items: [],
			providers: [],
			kinds: ["brief", "summary", "compare"],
		});
		renderHistory();
		expect(
			await screen.findByText("No Gaming analyses yet"),
		).toBeInTheDocument();
		const links = screen.getAllByRole("link", { name: /Go to Gaming/ });
		expect(links.length).toBeGreaterThan(0);
		expect(links.every((link) => link.getAttribute("href") === "/gaming")).toBe(
			true,
		);
	});

	it("reopens a stored record with its cited sources and baseline", async () => {
		renderDetail("record-compare");
		expect(await screen.findByText("Damage is up [1][2].")).toBeInTheDocument();
		expect(screen.getByText("Latest vs earlier")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Muse Dash 3.2" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Muse Dash 3.1" }),
		).toBeInTheDocument();
		expect(screen.getAllByText("Earlier patch").length).toBeGreaterThan(0);
		expect(screen.getByText(/AI-generated analysis/)).toBeInTheDocument();
		expect(mocks.fetchGamingHistoryEntry).toHaveBeenCalledWith(
			"record-compare",
		);
	});

	it("navigates from a reopened history citation to the exact reader target", async () => {
		const user = userEvent.setup();
		renderDetail("record-compare");
		await screen.findByText("Damage is up [1][2].");

		const latestCitations = await screen.findAllByRole("button", {
			name: /Open cited passage in Muse Dash 3.2/,
		});
		await user.click(latestCitations[0]!);
		const location = screen.getByLabelText("Location").textContent ?? "";
		expect(location).toContain("/gaming?");
		expect(location).toContain("record=record-compare");
		expect(location).toContain("note=steam%3Agid-3");
		expect(location).toContain("cite=1");
	});

	it("keeps a baseline citation targeting its own patch", async () => {
		const user = userEvent.setup();
		renderDetail("record-compare");
		await screen.findByText("Damage is up [1][2].");
		const baselineCitations = await screen.findAllByRole("button", {
			name: /Open cited passage in Muse Dash 3.1/,
		});
		await user.click(baselineCitations[0]!);
		const location = screen.getByLabelText("Location").textContent ?? "";
		expect(location).toContain("note=steam%3Agid-2");
		expect(location).toContain("cite=2");
	});

	it("regenerates a stored analysis and opens the new history entry", async () => {
		const user = userEvent.setup();
		renderDetail("record-compare");
		await screen.findByText("Damage is up [1][2].");

		await user.click(screen.getByRole("button", { name: "Regenerate" }));
		expect(mocks.startGamingIntelligenceJob).toHaveBeenCalledWith(
			"774171",
			{
				kind: "compare",
				noteKind: "all",
				latestNoteId: "steam:gid-3",
				baselineNoteId: "steam:gid-2",
				regenerate: true,
			},
			"steam",
		);
		await waitFor(() =>
			expect(mocks.fetchGamingHistoryEntry).toHaveBeenCalledWith(
				"record-regenerated",
			),
		);
	});

	it("shows a not-found state for a missing stored record", async () => {
		mocks.fetchGamingHistoryEntry.mockResolvedValue(null);
		renderDetail("missing");
		expect(
			await screen.findByText("This stored analysis was not found"),
		).toBeInTheDocument();
	});
});
