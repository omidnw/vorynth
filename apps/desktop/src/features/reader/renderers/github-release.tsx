import { RichContent } from "@/components/ui/RichContent";
import type { StoryRendererProps } from "./types";

/**
 * GitHub Release Story Renderer (v1.8.3).
 *
 * GitHub release feeds carry the release notes as the body and
 * `{ owner, repo }` in the source configuration. This renderer surfaces the
 * repo + version as chips above the notes so a release story reads like a
 * changelog entry, then renders the notes with the shared reading pipeline.
 */
const VERSION_RE = /\bv?\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/i;

export function GithubReleaseStoryRenderer({
	body,
	dir,
	detail,
}: StoryRendererProps) {
	const config = detail.source?.configuration ?? {};
	const owner = typeof config.owner === "string" ? config.owner : null;
	const repo = typeof config.repo === "string" ? config.repo : null;
	const repoLabel = owner && repo ? `${owner}/${repo}` : null;
	const version = body.match(VERSION_RE)?.[0];

	return (
		<div className="mx-auto max-w-prose font-body text-body-lg leading-relaxed text-on-surface">
			{repoLabel || version ? (
				<div className="mb-4 flex flex-wrap items-center gap-2">
					{repoLabel ? (
						<span
							className="inline-flex items-center rounded bg-surface-variant px-2 py-0.5 font-mono text-mono-technical text-on-surface-variant"
							dir="ltr"
						>
							{repoLabel}
						</span>
					) : null}
					{version ? (
						<span
							className="inline-flex items-center rounded bg-primary-container px-2 py-0.5 font-mono text-mono-technical text-on-primary-container"
							dir="ltr"
						>
							{version}
						</span>
					) : null}
				</div>
			) : null}
			<RichContent
				text={body}
				dir={dir}
				exportName={detail.article.title}
				className="mx-auto max-w-prose font-body text-body-lg leading-relaxed text-on-surface"
			/>
		</div>
	);
}
