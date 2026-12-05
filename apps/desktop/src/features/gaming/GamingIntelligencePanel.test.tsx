import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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
	generateGamingIntelligence: vi.fn(),
}));

vi.mock("@/features/gaming/gaming-api.js", () => ({
	...mocks,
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

function renderPanel(notes: GamingNote[]) {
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
					onRefresh={() => undefined}
				/>
				<LocationCapture />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	cleanup();
	mocks.fetchGamingIntelligenceStatus.mockResolvedValue({
		available: true,
		language: "en",
	});
	mocks.generateGamingIntelligence.mockResolvedValue(record("brief", null));
});

afterEach(async () => {
	await i18n.changeLanguage("en");
});

describe("GamingIntelligencePanel", () => {
	it("does not call the model on mount and generates a brief only on click", async () => {
		const user = userEvent.setup();
		renderPanel([LATEST, EARLIER, OLDER]);
		await screen.findByRole("button", { name: "Brief" });
		expect(mocks.generateGamingIntelligence).not.toHaveBeenCalled();

		await user.click(screen.getByRole("button", { name: "Brief" }));
		expect(mocks.generateGamingIntelligence).toHaveBeenCalledWith(
			"774171",
			{ kind: "brief" },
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
		await user.click(await screen.findByRole("button", { name: "Brief" }));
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
		mocks.generateGamingIntelligence.mockResolvedValue(record("summary", null));
		renderPanel([LATEST, EARLIER]);
		await user.click(await screen.findByRole("button", { name: "Summary" }));
		const citations = await screen.findAllByRole("button", {
			name: /Open cited passage in Muse Dash 3.2/,
		});
		await user.click(citations[0]!);
		const location = screen.getByLabelText("Location").textContent ?? "";
		expect(location).toContain("record=record-summary");
		expect(location).toContain("note=steam%3Agid-3");
	});

	it("defaults Compare to the previous patch and lets the reader pick an earlier baseline", async () => {
		const user = userEvent.setup();
		mocks.generateGamingIntelligence.mockResolvedValue(
			record("compare", EARLIER),
		);
		renderPanel([LATEST, EARLIER, OLDER]);

		await user.click(await screen.findByRole("button", { name: "Compare" }));
		expect(mocks.generateGamingIntelligence).toHaveBeenCalledWith(
			"774171",
			{ kind: "compare", baselineNoteId: "steam:gid-2" },
			"steam",
		);
		expect(await screen.findByText(/Latest vs earlier/)).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Compare against" }));
		await user.click(await screen.findByText(/Muse Dash 3.0/));
		await user.click(screen.getByRole("button", { name: "Compare" }));
		await waitFor(() =>
			expect(mocks.generateGamingIntelligence).toHaveBeenLastCalledWith(
				"774171",
				{ kind: "compare", baselineNoteId: "steam:gid-1" },
				"steam",
			),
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
		expect(screen.queryByRole("button", { name: "Brief" })).toBeNull();
	});

	it("disables Compare and explains when no earlier patch exists", async () => {
		renderPanel([LATEST]);
		const compare = await screen.findByRole("button", { name: "Compare" });
		expect(compare).toBeDisabled();
		expect(screen.getAllByText(/No earlier patch/).length).toBeGreaterThan(0);
	});

	it("renders the panel in Persian (FA)", async () => {
		await i18n.changeLanguage("fa");
		renderPanel([LATEST, EARLIER]);
		expect(
			await screen.findByText("تحلیل پچ با هوش مصنوعی"),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: "خلاصهٔ کوتاه" }),
		).toBeInTheDocument();
	});
});
