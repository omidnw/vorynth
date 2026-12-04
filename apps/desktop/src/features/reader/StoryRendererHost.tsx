import { useMemo } from "react";
import { usePluginStoryRenderers } from "@/plugins/plugin-hooks";
import { resolveStoryRenderer } from "./renderers/registry";
import type { StoryRendererProps } from "./renderers/types";

/**
 * Story Renderer host (v1.8.3) — resolves which renderer renders an article's
 * body and renders it. Resolution: the source's assigned renderer (core id or
 * plugin id) → per-source-type default → generic. Never throws — every story
 * renders, plugin or not.
 */
export function StoryRendererHost(props: StoryRendererProps) {
	const pluginRenderers = usePluginStoryRenderers();
	const pluginMap = useMemo(
		() =>
			Object.fromEntries(pluginRenderers.map((r) => [r.pluginId, r.Component])),
		[pluginRenderers],
	);
	const Renderer = useMemo(
		() => resolveStoryRenderer(props.detail, pluginMap),
		[props.detail, pluginMap],
	);
	return <Renderer {...props} />;
}
