import type { ArticleDetail, SourceType } from "@vorynth/types";
import { ArxivStoryRenderer } from "./arxiv";
import { GenericStoryRenderer } from "./generic";
import { GithubReleaseStoryRenderer } from "./github-release";
import type { StoryRendererComponent, StoryRendererMeta } from "./types";

/**
 * Story Renderer registry (v1.8.3).
 *
 * Core renderers ship with the app; plugin renderers (keyed by plugin id) are
 * contributed at runtime via `PluginBundleExports.StoryRenderer` and merged at
 * the point of use. Resolution order for a story: the source's explicit
 * assignment (`sources.storyRenderer`) → per-source-type default → generic.
 */

const CORE_RENDERERS: Record<string, StoryRendererMeta> = {
	generic: {
		id: "generic",
		name: "Generic",
		description:
			"The standard reading view — sanitized HTML or plain text, the same pipeline every source used before v1.8.3.",
		Component: GenericStoryRenderer,
	},
	"github-release": {
		id: "github-release",
		name: "GitHub Release",
		description:
			"Release-notes view — repo + version chips above the changelog body. The default for GitHub release feeds.",
		sourceTypes: ["github"],
		Component: GithubReleaseStoryRenderer,
	},
	arxiv: {
		id: "arxiv",
		name: "arXiv Paper",
		description:
			"Paper view — an Abstract label above the body. The default for arXiv feeds.",
		sourceTypes: ["arxiv"],
		Component: ArxivStoryRenderer,
	},
};

/** Per-source-type default renderer id ("auto" resolution). */
const DEFAULT_BY_TYPE: Partial<Record<SourceType, string>> = {
	github: "github-release",
	arxiv: "arxiv",
};

/** A core renderer by id (undefined for plugin ids / unknown). */
export function coreStoryRenderer(id: string): StoryRendererMeta | undefined {
	return CORE_RENDERERS[id];
}

/** The renderer id a source type defaults to ("auto" → this, else "generic"). */
export function defaultRendererIdFor(type: SourceType | undefined): string {
	return (type && DEFAULT_BY_TYPE[type]) || "generic";
}

/**
 * Resolve which renderer component renders a story. Checks the source's
 * explicit assignment (core first, then plugin renderers), falls back to the
 * per-type default, then to generic. Never throws — every story renders.
 */
export function resolveStoryRenderer(
	detail: ArticleDetail,
	pluginRenderers: Record<string, StoryRendererComponent>,
): StoryRendererComponent {
	const assigned = detail.source?.storyRenderer;
	if (assigned && assigned !== "auto") {
		const core = CORE_RENDERERS[assigned];
		if (core) return core.Component;
		const plugin = pluginRenderers[assigned];
		if (plugin) return plugin;
	}
	const fallback = defaultRendererIdFor(detail.source?.type);
	return (
		CORE_RENDERERS[fallback]?.Component ??
		CORE_RENDERERS["generic"]?.Component ??
		GenericStoryRenderer
	);
}

/** Core renderer metadata — the base of the source form's picker list. */
export const CORE_RENDERER_METAS: StoryRendererMeta[] =
	Object.values(CORE_RENDERERS);
