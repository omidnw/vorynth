import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import i18n from "@/i18n";
import { GamingIntelligencePanel } from "@/features/gaming/GamingIntelligencePanel.js";
import type {
	GamingGame,
	GamingIntelligenceRecord,
	GamingNote,
	GamingPatchSnapshot,
} from "@vorynth/types";

const mocks = vi.hoisted(() => ({
	fetchGamingIntelligenceStatus: vi.fn(),
	startGamingIntelligenceJob: vi.fn(),
	fetchGamingHistoryEntry: vi.fn(),
	fetchJob: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	fetchGamingIntelligenceStatus: mocks.fetchGamingIntelligenceStatus,
	startGamingIntelligenceJob: mocks.startGamingIntelligenceJob,
	fetchGamingHistoryEntry: mocks.fetchGamingHistoryEntry,
}));

vi.mock("@/features/jobs/jobs-api.js", () => ({
	fetchJob: mocks.fetchJob,
}));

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
	noteCount: 3,
};

function note(
	id: string,
	title: string,
	publishedAt: number,
	contentText: string,
	kind: "patch" | "announcement" | "external" = "patch",
): GamingNote {
	return {
		id,
		provider: "steam",
		appId: "774171",
		providerItemId: id.split(":")[1] ?? id,
		title,
		url: `https://store.steampowered.com/news/app/774171/view/${id.split(":")[1]}`,
		author: null,
		feedName: "steam_community_announcements",
		feedType: 1,
		tags: kind === "patch" ? ["patchnotes"] : [],
		kind,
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
	"Damage increased from 20 to 24. Cooldown reduced from 12s to 10s.",
);
const EARLIER = note(
	"steam:gid-2",
	"Muse Dash 3.1",
	Date.UTC(2026, 1, 1),
	"Damage was 18. Cooldown was 12s.",
);
const OLDER = note(
	"steam:gid-1",
	"Muse Dash 3.0",
	Date.UTC(2026, 0, 1),
	"Damage was 15. Cooldown was 14s.",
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

function record(
	kind: "brief" | "summary" | "compare",
	baseline: GamingNote | null,
): GamingIntelligenceRecord {
	const latest = snapshot(LATEST, "latest");
	const base = baseline ? snapshot(baseline, "baseline") : null;
	return {
		id: `record-${kind}`,
		sourcePlugin: "gaming",
		provider: "steam",
		providerAppId: "774171",
		gameTitle: "Muse Dash",
		kind,
		language: "en",
		inputHash: `hash-${kind}`,
		latest,
		baseline: base,
		payload: {
			kind,
			headline: "Damage is up [1].",
			summary: "Damage rose from 20 to 24 [1].",
			points: [
				{ text: "Cooldown is 10s [1].", evidence: "fact", citations: [1] },
			],
			changes: [
				{
					metric: "Damage",
					before: "20",
					after: "24",
					unit: "damage",
					direction: "buff",
					evidence: "fact",
					delta: "+4",
					deltaPercent: 20,
					text: "Damage rose from 20 to 24 [1].",
					citations: [1],
				},
			],
			implications: [
				{
					text: "Faster damage may reward aggression [1].",
					evidence: "inference",
					citations: [1],
				},
			],
			fixes: [],
			citations: [
				{
					n: 1,
					noteId: latest.id,
					title: latest.title,
					url: latest.url,
					publishedAt: latest.publishedAt,
					sourceLabel: latest.sourceLabel,
					kind: "patch",
					role: "latest",
					anchor: {
						quote: "Damage increased from 20 to 24.",
						contentHash: latest.contentHash,
						occurrence: 0,
						before: "",
						after: " Cooldown reduced from 12s to 10s.",
					},
				},
				...(base
					? [
							{
								n: 2,
								noteId: base.id,
								title: base.title,
								url: base.url,
								publishedAt: base.publishedAt,
								sourceLabel: base.sourceLabel,
								kind: "patch" as const,
								role: "baseline" as const,
								anchor: {
									quote: "Damage was 18.",
									contentHash: base.contentHash,
									occurrence: 0,
									before: "",
									after: " Cooldown was 12s.",
								},
							},
						]
					: []),
			],
			sources: base ? [latest, base] : [latest],
			comparison: base
				? {
						latestNoteId: latest.id,
						baselineNoteId: base.id,
						latestPublishedAt: latest.publishedAt,
						baselinePublishedAt: base.publishedAt,
					}
				: null,
			language: "en",
			generatedAt: Date.UTC(2026, 2, 2),
			aiGenerated: true,
		},
		tokensUsed: 30,
		createdAt: Date.UTC(2026, 2, 2),
		updatedAt: Date.UTC(2026, 2, 2),
	};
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

function renderPanel(notes: GamingNote[], focusRecordId?: string) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter>
				<GamingIntelligencePanel
					appId={GAME.appId}
					provider={GAME.provider}
					notes={notes}
					scope="all"
					focusRecordId={focusRecordId}
					onRefresh={() => undefined}
				/>
				<LocationCapture />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

let lastKind: "brief" | "summary" | "compare" = "brief";

function doneJob() {
	return {
		id: "job-1",
		kind: "gaming",
		label: "Gaming brief",
		status: "done",
		progress: { message: "Done", fraction: 1, itemsDone: 1, itemsTotal: 1 },
		startedAt: new Date().toISOString(),
		finishedAt: new Date().toISOString(),
		durationMs: 10,
		error: null,
		result: { recordId: `record-${lastKind}` },
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	lastKind = "brief";
	mocks.fetchGamingIntelligenceStatus.mockResolvedValue({
		available: true,
		language: "en",
	});
	mocks.startGamingIntelligenceJob.mockImplementation(
		async (
			_appId: string,
			input: { kind: "brief" | "summary" | "compare" },
		) => {
			lastKind = input.kind;
			return doneJob();
		},
	);
	mocks.fetchJob.mockImplementation(async () => doneJob());
	mocks.fetchGamingHistoryEntry.mockImplementation(async (id: string) => {
		const kind = (id.replace("record-", "") || "brief") as
			"brief" | "summary" | "compare";
		return record(kind, kind === "compare" ? EARLIER : null);
	});
});

afterEach(async () => {
	await i18n.changeLanguage("en");
});

describe("GamingIntelligencePanel", () => {
	it("does not call the model on mount and generates a brief only on click", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER, OLDER]);
		await screen.findByRole("button", { name: "Brief (Newest note)" });
		expect(mocks.startGamingIntelligenceJob).not.toHaveBeenCalled();

		await user.click(
			screen.getByRole("button", { name: "Brief (Newest note)" }),
		);
		expect(mocks.startGamingIntelligenceJob).toHaveBeenCalledWith(
			"774171",
			{ kind: "brief", noteKind: "all" },
			"steam",
		);
		expect(await screen.findByText(/Damage is up/)).toBeInTheDocument();
		expect(screen.getByText(/AI-generated analysis/)).toBeInTheDocument();
		// The cited source keeps its patch label and date.
		expect(
			screen.getByRole("link", { name: "Muse Dash 3.2" }),
		).toBeInTheDocument();
		expect(screen.getAllByText("Documented").length).toBeGreaterThan(0);
	});

	it("navigates from a Brief citation to the exact stored record and note", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER, OLDER]);
		await user.click(
			await screen.findByRole("button", { name: "Brief (Newest note)" }),
		);
		const citations = await screen.findAllByRole("button", {
			name: /Open cited passage in Muse Dash 3.2/,
		});
		await user.click(citations[0]!);
		const location = screen.getByLabelText("Location").textContent ?? "";
		expect(location).toContain("/gaming?");
		expect(location).toContain("record=record-brief");
		expect(location).toContain("note=steam%3Agid-3");
		expect(location).toContain("cite=1");
	});

	it("navigates from a Summary citation with the summary record id", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER]);
		await user.click(
			await screen.findByRole("button", { name: "Summary (Newest note)" }),
		);
		const citations = await screen.findAllByRole("button", {
			name: /Open cited passage in Muse Dash 3.2/,
		});
		await user.click(citations[0]!);
		const location = screen.getByLabelText("Location").textContent ?? "";
		expect(location).toContain("record=record-summary");
		expect(location).toContain("note=steam%3Agid-3");
	});

	it("defaults Compare to the two newest notes and lets the reader pick both sides", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER, OLDER]);

		await user.click(await screen.findByRole("button", { name: "Compare" }));
		expect(mocks.startGamingIntelligenceJob).toHaveBeenCalledWith(
			"774171",
			{
				kind: "compare",
				latestNoteId: "steam:gid-3",
				baselineNoteId: "steam:gid-2",
				noteKind: "all",
			},
			"steam",
		);
		expect(await screen.findByText(/Latest vs earlier/)).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Compare against" }));
		await user.click(
			within(await screen.findByRole("listbox")).getByText(/Muse Dash 3.0/),
		);
		await user.click(screen.getByRole("button", { name: "Compare" }));
		await waitFor(() =>
			expect(mocks.startGamingIntelligenceJob).toHaveBeenLastCalledWith(
				"774171",
				{
					kind: "compare",
					latestNoteId: "steam:gid-3",
					baselineNoteId: "steam:gid-1",
					noteKind: "all",
				},
				"steam",
			),
		);

		await user.click(screen.getByRole("button", { name: "First note" }));
		await user.click(
			within(await screen.findByRole("listbox")).getByText(/Muse Dash 3.1/),
		);
		await user.click(screen.getByRole("button", { name: "Compare" }));
		await waitFor(() =>
			expect(mocks.startGamingIntelligenceJob).toHaveBeenLastCalledWith(
				"774171",
				{
					kind: "compare",
					latestNoteId: "steam:gid-2",
					baselineNoteId: "steam:gid-1",
					noteKind: "all",
				},
				"steam",
			),
		);
	});

	it("warns that a mixed-type comparison is allowed but rarely useful", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER]);
		await screen.findByRole("button", { name: "Compare" });
		expect(screen.getByText(/rarely makes sense/i)).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Covers" }));
		await user.click(
			await screen.findByRole("button", { name: "Patch notes" }),
		);
		expect(screen.queryByText(/rarely makes sense/i)).toBeNull();
	});

	it("keeps Compare sides inside the chosen section", async () => {
		const user = userEvent.setup();
		const seasonFive = note(
			"steam:ann-2",
			"Muse Dash Season 5",
			Date.UTC(2026, 3, 1),
			"Season 5 starts now.",
			"announcement",
		);
		const seasonFour = note(
			"steam:ann-1",
			"Muse Dash Season 4",
			Date.UTC(2026, 2, 15),
			"Season 4 started.",
			"announcement",
		);
		renderPanel([seasonFive, seasonFour, LATEST]);

		await screen.findByRole("button", { name: "Compare" });
		await user.click(screen.getByRole("button", { name: "Covers" }));
		await user.click(
			within(await screen.findByRole("listbox")).getByText("Announcements"),
		);
		await user.click(screen.getByRole("button", { name: "Compare" }));
		expect(mocks.startGamingIntelligenceJob).toHaveBeenLastCalledWith(
			"774171",
			{
				kind: "compare",
				latestNoteId: "steam:ann-2",
				baselineNoteId: "steam:ann-1",
				noteKind: "announcement",
			},
			"steam",
		);
	});

	it("lets the reader pick the scope and names the exact note being analysed", async () => {
		const user = userEvent.setup();
		const anniversary = note(
			"steam:gid-ann",
			"Muse Dash Anniversary",
			Date.UTC(2026, 3, 1),
			"The anniversary update is live.",
			"announcement",
		);
		renderPanel([anniversary, LATEST]);

		await screen.findByRole("button", { name: "Brief (Newest note)" });
		expect(
			screen.getByText(/Will analyze: Muse Dash Anniversary/),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Covers" }));
		await user.click(
			within(await screen.findByRole("listbox")).getByText("Announcements"),
		);
		expect(
			await screen.findByText(/Will analyze: Muse Dash Anniversary/),
		).toBeInTheDocument();

		await user.click(
			screen.getByRole("button", { name: "Brief (Announcements)" }),
		);
		expect(mocks.startGamingIntelligenceJob).toHaveBeenCalledWith(
			"774171",
			{ kind: "brief", noteKind: "announcement" },
			"steam",
		);
	});

	it("reopens a history record from a citation and regenerates its exact inputs", async () => {
		const user = userEvent.setup();
		const focused = record("compare", OLDER);
		focused.payload.comparison = {
			latestNoteId: EARLIER.id,
			baselineNoteId: OLDER.id,
			latestPublishedAt: EARLIER.publishedAt,
			baselinePublishedAt: OLDER.publishedAt,
		};
		mocks.fetchGamingHistoryEntry.mockResolvedValue(focused);

		renderPanel([LATEST, EARLIER, OLDER], "record-compare");

		// The stored record renders without any click (citation jump).
		expect(await screen.findByText(/Latest vs earlier/)).toBeInTheDocument();
		// Its stored compare sides are selected.
		expect(
			screen.getByRole("button", { name: "First note" }),
		).toHaveTextContent("Muse Dash 3.1");
		expect(
			screen.getByRole("button", { name: "Compare against" }),
		).toHaveTextContent("Muse Dash 3.0");

		await user.click(screen.getByRole("button", { name: "Regenerate" }));
		expect(mocks.startGamingIntelligenceJob).toHaveBeenCalledWith(
			"774171",
			{
				kind: "compare",
				latestNoteId: "steam:gid-2",
				baselineNoteId: "steam:gid-1",
				noteKind: "all",
				regenerate: true,
			},
			"steam",
		);
	});

	it("shows a no-model state instead of generation controls", async () => {
		mocks.fetchGamingIntelligenceStatus.mockResolvedValue({
			available: false,
			language: "en",
		});
		renderPanel([LATEST, EARLIER]);
		expect(
			await screen.findByText(/No AI model is configured/),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Brief (Newest note)" }),
		).toBeNull();
	});

	it("disables Compare and explains when a second note is missing", async () => {
		renderPanel([LATEST]);
		const compare = await screen.findByRole("button", { name: "Compare" });
		expect(compare).toBeDisabled();
		expect(
			screen.getByText(/second cached note in this scope/i),
		).toBeInTheDocument();
	});

	it("renders the panel in Persian (FA)", async () => {
		await i18n.changeLanguage("fa");
		renderPanel([LATEST, EARLIER]);
		expect(
			await screen.findByText("تحلیل پچ با هوش مصنوعی"),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", {
				name: "خلاصهٔ کوتاه (جدیدترین یادداشت)",
			}),
		).toBeInTheDocument();
	});
});
