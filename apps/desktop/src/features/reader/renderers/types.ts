import type { ArticleDetail, SourceType } from "@vorynth/types";
import type { ComponentType } from "react";

/**
 * Story Renderer contract (v1.8.3).
 *
 * A Story Renderer is a React component that renders the BODY of a collected
 * story in the reader. Every source has one — assigned explicitly
 * (`sources.storyRenderer`) or resolved by source type, falling back to
 * `generic` (the original reader pipeline). Renderers are display-only: they
 * never modify stored content (R-A05) and must sanitize any markup they render
 * (R-A06 — feed HTML is untrusted).
 *
 * The reader keeps translation, media gallery, and the action bar OUTSIDE
 * renderers, so every renderer inherits them uniformly.
 */

/** Props every Story Renderer receives. */
export interface StoryRendererProps {
	/**
	 * The resolved display body — translation when shown, else the read-time
	 * cleaned original, else the raw stored `content`. Empty bodies arrive as
	 * the reader's localized "no content" message.
	 */
	body: string;
	/**
	 * The source's own HTML body as collected (`articles.raw_content`), when
	 * one exists. NULL/absent for plain-text sources (GitHub/arXiv). Render it
	 * only through a sanitizer (DOMPurify) with a conservative allowlist.
	 */
	rawBody?: string | null;
	/** Text direction for the body ("ltr" | "rtl"). */
	dir: string;
	/** The full article + source payload the reader loaded. */
	detail: ArticleDetail;
}

export type StoryRendererComponent = ComponentType<StoryRendererProps>;

/** Metadata for one renderer — shown in the source form's picker. */
export interface StoryRendererMeta {
	id: string;
	/** Display name (localized label id or plain string). */
	name: string;
	/** One-line description for the picker. */
	description: string;
	/** When set, the picker only offers this renderer for these source types. */
	sourceTypes?: SourceType[];
	Component: StoryRendererComponent;
}
