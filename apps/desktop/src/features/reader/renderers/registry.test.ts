import { describe, expect, it } from "vitest";
import type { ArticleDetail, Source } from "@vorynth/types";
import {
	CORE_RENDERER_METAS,
	defaultRendererIdFor,
	resolveStoryRenderer,
} from "./registry";
import { GenericStoryRenderer } from "./generic";
import { GithubReleaseStoryRenderer } from "./github-release";
import { ArxivStoryRenderer } from "./arxiv";
import type { StoryRendererComponent } from "./types";

/**
 * Story Renderer registry (v1.8.3) — resolution order: the source's explicit
 * assignment (core id or plugin id) → per-source-type default → generic.
 */
function makeSource(overrides: Partial<Source> = {}): Source {
	return {
		id: "src-1",
		name: "Example",
		url: "https://example.com",
		type: "rss",
		category: "other",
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

function makeDetail(source: Source): ArticleDetail {
	return {
		article: {
			id: "art-1",
			sourceId: source.id,
			title: "Story",
			content: "Body.",
			url: "https://example.com/1",
			author: null,
			publishedAt: null,
			collectedAt: new Date(),
			hash: "h",
		},
		sourceName: source.name,
		sourceCategory: source.category,
		source,
	};
}

describe("defaultRendererIdFor", () => {
	it("maps github → github-release and arxiv → arxiv", () => {
		expect(defaultRendererIdFor("github")).toBe("github-release");
		expect(defaultRendererIdFor("arxiv")).toBe("arxiv");
	});

	it("defaults everything else to generic", () => {
		expect(defaultRendererIdFor("rss")).toBe("generic");
		expect(defaultRendererIdFor("html")).toBe("generic");
		expect(defaultRendererIdFor(undefined)).toBe("generic");
	});
});

describe("resolveStoryRenderer", () => {
	const noPlugins = {};

	it("uses the explicit core assignment", () => {
		const Renderer = resolveStoryRenderer(
			makeDetail(makeSource({ storyRenderer: "github-release" })),
			noPlugins,
		);
		expect(Renderer).toBe(GithubReleaseStoryRenderer);
	});

	it("uses a plugin renderer when the assignment is a plugin id", () => {
		const PluginRenderer: StoryRendererComponent = () => null;
		const Renderer = resolveStoryRenderer(
			makeDetail(makeSource({ storyRenderer: "my-renderer" })),
			{ "my-renderer": PluginRenderer },
		);
		expect(Renderer).toBe(PluginRenderer);
	});

	it("falls back to the type default under auto", () => {
		const Renderer = resolveStoryRenderer(
			makeDetail(makeSource({ type: "github" })),
			noPlugins,
		);
		expect(Renderer).toBe(GithubReleaseStoryRenderer);
	});

	it("falls back to generic when the assigned id doesn't resolve", () => {
		const Renderer = resolveStoryRenderer(
			makeDetail(makeSource({ storyRenderer: "does-not-exist" })),
			noPlugins,
		);
		expect(Renderer).toBe(GenericStoryRenderer);
	});

	it("renders every story — explicit, type-default, and unknown all resolve", () => {
		for (const source of [
			makeSource({ type: "rss" }),
			makeSource({ type: "arxiv" }),
			makeSource({ type: "github" }),
			makeSource({ storyRenderer: "unknown-plugin" }),
		]) {
			expect(typeof resolveStoryRenderer(makeDetail(source), noPlugins)).toBe(
				"function",
			);
		}
	});
});

describe("CORE_RENDERER_METAS", () => {
	it("exposes the three core renderers with ids + components", () => {
		const ids = CORE_RENDERER_METAS.map((m) => m.id);
		expect(ids).toContain("generic");
		expect(ids).toContain("github-release");
		expect(ids).toContain("arxiv");
		const github = CORE_RENDERER_METAS.find((m) => m.id === "github-release");
		expect(github?.sourceTypes).toEqual(["github"]);
		expect(github?.Component).toBe(GithubReleaseStoryRenderer);
		const arxiv = CORE_RENDERER_METAS.find((m) => m.id === "arxiv");
		expect(arxiv?.Component).toBe(ArxivStoryRenderer);
	});
});
