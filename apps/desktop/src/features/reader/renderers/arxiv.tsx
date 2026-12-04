import { useTranslation } from "@/i18n";
import { RichContent } from "@/components/ui/RichContent";
import type { StoryRendererProps } from "./types";

/**
 * arXiv Story Renderer (v1.8.3).
 *
 * arXiv feeds carry the paper abstract as the body. This renderer labels it
 * "Abstract" (an eyebrow above the reading column) so the reader signals the
 * story is a paper's abstract, not a full article — the paper itself lives at
 * the story URL. The body then renders with the shared reading pipeline.
 */
export function ArxivStoryRenderer({ body, dir, detail }: StoryRendererProps) {
	const { t } = useTranslation();

	return (
		<div className="mx-auto max-w-prose font-body text-body-lg leading-relaxed text-on-surface">
			<p className="mb-4 font-label text-label-sm uppercase tracking-widest text-on-tertiary-container">
				{t("article.rendererArxivAbstract")}
			</p>
			<RichContent
				text={body}
				dir={dir}
				exportName={detail.article.title}
				className="mx-auto max-w-prose font-body text-body-lg leading-relaxed text-on-surface"
			/>
		</div>
	);
}
