import { RichContent } from "@/components/ui/RichContent";
import type { StoryRendererProps } from "./types";

/**
 * Generic Story Renderer (v1.8.3) — the ORIGINAL reader body pipeline, extracted
 * verbatim so existing behavior is byte-identical. Renders the resolved body:
 * sanitized HTML when it carries markup (feed `content:encoded`), plain
 * pre-wrapped text otherwise. Used for every source without a specialized or
 * plugin renderer, and as the fallback when a renderer id doesn't resolve.
 */
export function GenericStoryRenderer({
	body,
	dir,
	detail,
}: StoryRendererProps) {
	return (
		<RichContent
			text={body}
			dir={dir}
			exportName={detail.article.title}
			className="mx-auto max-w-prose font-body text-body-lg leading-relaxed text-on-surface"
		/>
	);
}
