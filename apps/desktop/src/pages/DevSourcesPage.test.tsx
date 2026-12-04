import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { Article, Insight, Source, TodaysBrief } from "@vorynth/types";
import { DevSourcesPage } from "./DevSourcesPage.js";
import { DevOnly } from "@/components/shell/DevOnly.js";

const mocks = vi.hoisted(() => ({
	fetchSources: vi.fn(),
	fetchSourceArticles: vi.fn(),
	fetchArticleInsight: vi.fn(),
	fetchRange: vi.fn(),
	generateArticleInsight: vi.fn(),
}));

vi.mock("@/features/sources/sources-api.js", () => ({
	fetchSources: mocks.fetchSources,
	fetchSourceArticles: mocks.fetchSourceArticles,
}));
vi.mock("@/features/brief/brief-api.js", () => ({
	fetchRange: mocks.fetchRange,
}));
vi.mock("@/features/reader/reader-api.js", () => ({
	fetchArticleInsight: mocks.fetchArticleInsight,
	generateArticleInsight: mocks.generateArticleInsight,
}));

function makeSource(overrides: Partial<Source> = {}): Source {
	return {
		id: "src-1",
		name: "Example Blog",
		url: "https://example.com",
		type: "rss",
		category: "ai",
		adapter: "rss",
		configuration: {},
		enabled: true,
		storyRenderer: "auto",
		status: "active",
		structure: null,
		listId: null,
		country: null,
		city: null,
		language: null,
		scope: null,
		authority: null,
		impactAreas: null,
		tags: null,
		fetchWindowDays: 7,
		fetchFrom: null,
		fetchTo: null,
		lastCheckedAt: null,
		createdAt: new Date(),
		...overrides,
	};
}

function makeArticle(id: string, title: string): Article {
	return {
		id,
		sourceId: "src-1",
		title,
		content: "Body.",
		url: `https://example.com/${id}`,
		author: null,
		publishedAt: null,
		collectedAt: new Date(),
		hash: id,
	};
}

const insight: Insight = {
	id: "ins-1",
	clusterId: null,
	articleId: "art-1",
	summary: "Summary",
	significance: "Why it matters",
	impact: "Impact",
	importanceScore: 80,
	importanceTier: "signal",
	category: "ai",
	recommendedAction: "Action",
	generatedLanguage: "en",
	originalSummary: null,
	originalSignificance: null,
	originalImpact: null,
	originalRecommendedAction: null,
	createdAt: new Date(),
};

function renderPage() {
	const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={qc}>
			<MemoryRouter initialEntries={["/dev/sources"]}>
				<Routes>
					<Route path="/dev/sources" element={<DevSourcesPage />} />
					<Route path="/articles/:id" element={<div>ARTICLE PAGE</div>} />
					<Route path="/insights/:id" element={<div>INSIGHT PAGE</div>} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

describe("DevSourcesPage (dev-only, v1.8.3)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.fetchSources.mockResolvedValue([
			makeSource({ id: "src-1", name: "Alpha Blog" }),
			makeSource({ id: "src-2", name: "Beta Blog" }),
		]);
		mocks.fetchSourceArticles.mockImplementation((id: string) =>
			Promise.resolve({
				articles:
					id === "src-1"
						? [makeArticle("art-1", "Alpha story")]
						: [makeArticle("art-2", "Beta story")],
				total: 1,
				prunedNote: null,
			}),
		);
		mocks.fetchArticleInsight.mockImplementation((id: string) =>
			Promise.resolve(id === "art-1" ? insight : null),
		);
		mocks.fetchRange.mockResolvedValue({
			report: null,
			entries: [
				{
					rank: 1,
					article: makeArticle("art-1", "Alpha story"),
					category: "ai",
					sourceNames: ["Alpha Blog"],
					score: 90,
					importanceTier: "signal",
					ranking: {
						sourceReliability: 1,
						freshnessScore: 1,
						lengthSignal: 1,
					},
					insight,
				},
			],
			totalStories: 1,
			totalSources: 1,
			intelligenceEnabled: false,
			generatedAt: null,
		} satisfies TodaysBrief);
	});

	afterEach(() => vi.unstubAllEnvs());

	it("renders one latest blog per source, rendered inline by the Story Renderer", async () => {
		renderPage();
		// "Alpha Blog" appears in both the brief row and the per-source header.
		await waitFor(() => {
			expect(screen.getAllByText("Alpha Blog").length).toBeGreaterThan(0);
		});
		expect(screen.getByText("Beta Blog")).toBeInTheDocument();
		// "Alpha story" also appears in the brief row; "Beta story" only in the preview.
		await waitFor(() => {
			expect(screen.getAllByText("Alpha story").length).toBeGreaterThan(0);
		});
		expect(screen.getByText("Beta story")).toBeInTheDocument();
		// The body renders INLINE through the generic Story Renderer (RichContent).
		await waitFor(() => {
			expect(screen.getAllByText("Body.").length).toBe(2);
		});

		await waitFor(() => {
			expect(mocks.fetchSourceArticles).toHaveBeenCalledTimes(2);
		});
		const articleLinks = screen
			.getAllByRole("link", { name: "Article view" })
			.map((a) => a.getAttribute("href"));
		expect(articleLinks).toContain("/articles/art-1");
		expect(articleLinks).toContain("/articles/art-2");
	});

	it("shows the insight card when an insight exists and a Generate button otherwise", async () => {
		renderPage();
		await waitFor(() => {
			expect(mocks.fetchArticleInsight).toHaveBeenCalledTimes(2);
		});
		const insightLink = await screen.findByRole("link", {
			name: "Insight view",
		});
		expect(insightLink.getAttribute("href")).toBe("/insights/ins-1");
		// Alpha's insight card renders the analysis fields inline.
		expect(screen.getByText("Why it matters:")).toBeInTheDocument();
		expect(screen.getByText("Impact:")).toBeInTheDocument();
		expect(screen.getByText("Recommended action:")).toBeInTheDocument();
		// Beta has no insight — a Generate button instead of a dead link.
		expect(screen.getByText("No insight yet.")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Generate insight" }),
		).toBeInTheDocument();
	});

	it("generates an insight on demand and flips the card to the insight", async () => {
		const user = userEvent.setup();
		// Deterministic: generation flips the lookup so the refetch returns it.
		let generated = false;
		mocks.generateArticleInsight.mockImplementation(async (id: string) => {
			generated = true;
			return { ...insight, id: "ins-2", articleId: id };
		});
		mocks.fetchArticleInsight.mockImplementation((id: string) =>
			Promise.resolve(
				id === "art-1"
					? insight
					: generated
						? { ...insight, id: "ins-2", articleId: "art-2" }
						: null,
			),
		);
		renderPage();
		await screen.findByRole("button", { name: "Generate insight" });

		await user.click(screen.getByRole("button", { name: "Generate insight" }));
		await waitFor(() => {
			expect(mocks.generateArticleInsight).toHaveBeenCalledWith("art-2");
		});
		// The insight query refetches after generation — both cards now render it.
		await waitFor(() => {
			expect(screen.getAllByText("Recommended action:").length).toBe(2);
		});
	});

	it("shows a window hint when a source has no articles in its fetch window", async () => {
		mocks.fetchSourceArticles.mockImplementation((id: string) =>
			Promise.resolve({
				articles: id === "src-1" ? [makeArticle("art-1", "Alpha story")] : [],
				total: 0,
				prunedNote: null,
			}),
		);
		renderPage();
		await screen.findByText("Alpha story");
		expect(
			screen.getByText(
				"No articles in the 7d fetch window yet — the feed may not have published recently.",
			),
		).toBeInTheDocument();
	});

	it("lists today's brief entries with Article + Insight views", async () => {
		renderPage();
		expect(await screen.findByText("Today's brief")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Open brief" }).getAttribute("href"),
		).toBe("/brief");
		// The brief entry's own Article + Insight links.
		await waitFor(() => {
			expect(
				screen.getAllByRole("link", { name: "Article" }).length,
			).toBeGreaterThan(0);
		});
		expect(
			screen.getByRole("link", { name: "Insight" }).getAttribute("href"),
		).toBe("/insights/ins-1");
	});
});

describe("DevOnly guard (v1.8.3)", () => {
	afterEach(() => vi.unstubAllEnvs());

	it("renders children in dev builds", () => {
		vi.stubEnv("DEV", true);
		render(
			<MemoryRouter initialEntries={["/dev/tools"]}>
				<Routes>
					<Route
						path="/dev/tools"
						element={
							<DevOnly>
								<div>SECRET DEV TOOL</div>
							</DevOnly>
						}
					/>
					<Route path="/" element={<div>HOME</div>} />
				</Routes>
			</MemoryRouter>,
		);
		expect(screen.getByText("SECRET DEV TOOL")).toBeInTheDocument();
	});

	it("redirects to / when not in dev (production build)", () => {
		vi.stubEnv("DEV", false);
		render(
			<MemoryRouter initialEntries={["/dev/tools"]}>
				<Routes>
					<Route
						path="/dev/tools"
						element={
							<DevOnly>
								<div>SECRET DEV TOOL</div>
							</DevOnly>
						}
					/>
					<Route path="/" element={<div>HOME</div>} />
				</Routes>
			</MemoryRouter>,
		);
		expect(screen.queryByText("SECRET DEV TOOL")).not.toBeInTheDocument();
		expect(screen.getByText("HOME")).toBeInTheDocument();
	});
});
