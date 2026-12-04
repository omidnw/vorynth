import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ArticleDetail, Source } from "@vorynth/types";
import { GithubReleaseStoryRenderer } from "./github-release";
import { ArxivStoryRenderer } from "./arxiv";
import type { StoryRendererProps } from "./types";
import {
	usePluginContributions,
	pluginStoryRenderers,
} from "@/plugins/plugin-contributions.js";

/** Minimal ArticleDetail fixture for renderer component tests. */
function makeDetail(sourceOverrides: Partial<Source> = {}): ArticleDetail {
	return {
		article: {
			id: "art-1",
			sourceId: "src-1",
			title: "Story",
			content: "Body text.",
			rawContent: "<p>Body text.</p>",
			url: "https://example.com/1",
			author: null,
			publishedAt: null,
			collectedAt: new Date(),
			hash: "h",
		},
		sourceName: "Example",
		sourceCategory: "other",
		source: {
			id: "src-1",
			name: "Example",
			url: "https://example.com",
			type: "github",
			category: "other",
			adapter: "github-releases",
			configuration: { owner: "openai", repo: "gpt-oss" },
			enabled: true,
			storyRenderer: "github-release",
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
			...sourceOverrides,
		},
	};
}

const props = (detail: ArticleDetail): StoryRendererProps => ({
	body: "Body text.",
	rawBody: detail.article.rawContent,
	dir: "ltr",
	detail,
});

describe("GithubReleaseStoryRenderer (v1.8.3)", () => {
	it("shows the repo + version chips from the source configuration and body", () => {
		render(
			<GithubReleaseStoryRenderer
				{...props(
					makeDetail({
						configuration: { owner: "openai", repo: "gpt-oss" },
					}),
				)}
				body="gpt-oss v2.0.0 — a new model"
			/>,
		);
		expect(screen.getByText("openai/gpt-oss")).toBeInTheDocument();
		expect(screen.getByText("v2.0.0")).toBeInTheDocument();
		expect(
			screen.getByText("gpt-oss v2.0.0 — a new model"),
		).toBeInTheDocument();
	});

	it("renders without chips when there is no repo/version", () => {
		const { container } = render(
			<GithubReleaseStoryRenderer
				{...props(
					makeDetail({
						type: "rss",
						adapter: "rss",
						configuration: {},
						storyRenderer: "auto",
					}),
				)}
				body="Just a release note."
			/>,
		);
		// No chip markup — the body is the whole content.
		expect(container.querySelector(".bg-surface-variant")).toBeNull();
		expect(screen.getByText("Just a release note.")).toBeInTheDocument();
	});
});

describe("ArxivStoryRenderer (v1.8.3)", () => {
	it("labels the body as an Abstract", () => {
		render(
			<ArxivStoryRenderer
				{...props(makeDetail({ type: "arxiv", adapter: "arxiv" }))}
			/>,
		);
		expect(screen.getByText("Abstract")).toBeInTheDocument();
		expect(screen.getByText("Body text.")).toBeInTheDocument();
	});
});

describe("pluginStoryRenderers (v1.8.3)", () => {
	it("collects StoryRenderer contributions keyed by plugin id", () => {
		usePluginContributions.getState().clear();
		const PluginRenderer = () => <div>plugin-rendered</div>;
		usePluginContributions.getState().register({
			id: "my-renderer",
			name: "My Renderer",
			version: "1.0.0",
			exports: { StoryRenderer: PluginRenderer },
		});
		// A plugin WITHOUT a StoryRenderer must not appear.
		usePluginContributions.getState().register({
			id: "plain-theme",
			name: "Plain Theme",
			version: "1.0.0",
			exports: { themes: [] },
		});

		const renderers = pluginStoryRenderers();
		expect(renderers).toHaveLength(1);
		expect(renderers[0]?.pluginId).toBe("my-renderer");
		expect(renderers[0]?.Component).toBe(PluginRenderer);

		usePluginContributions.getState().clear();
		vi.clearAllMocks();
	});
});
