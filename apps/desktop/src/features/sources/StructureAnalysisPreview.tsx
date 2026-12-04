import { useMemo } from "react";
import { useTranslation, useTextDirection } from "@/i18n";
import type {
	SourceCategory,
	SourceExtractionMode,
	SourceType,
	VerifySourceResult,
} from "@vorynth/types";
import { StoryRendererHost } from "@/features/reader/StoryRendererHost";
import type { StoryRendererProps } from "@/features/reader/renderers/types";

/**
 * Structure analysis + live Story Renderer preview (v1.8.3) — shown inside the
 * source form after a successful Test fetch.
 *
 * What the engine found about the feed (fields present, body length) plus its
 * Story Renderer / extraction-mode suggestion, and a LIVE preview of the first
 * sampled story rendered by the currently selected renderer — so the user sees
 * exactly how their stories will look before saving.
 */
export function StructureAnalysisPreview({
	result,
	sourceType,
	sourceName,
	sourceCategory,
	storyRenderer,
	configuration,
	onApplySuggestion,
}: {
	result: VerifySourceResult;
	sourceType: SourceType;
	sourceName: string;
	sourceCategory: SourceCategory;
	storyRenderer: string;
	configuration: Record<string, unknown>;
	onApplySuggestion: (
		renderer: string,
		extraction: SourceExtractionMode,
	) => void;
}) {
	const { t } = useTranslation();
	const textDir = useTextDirection();
	const structure = result.structure;
	const sample = result.sampleItems?.[0];

	const previewDetail = useMemo<StoryRendererProps["detail"]>(() => {
		if (!sample) return null as never;
		return {
			article: {
				id: "preview",
				sourceId: "preview-source",
				title: sample.title,
				content: sample.content,
				rawContent: sample.rawContent,
				url: sample.url,
				author: null,
				publishedAt: null,
				collectedAt: new Date(),
				hash: "preview",
			},
			sourceName,
			sourceCategory,
			source: {
				id: "preview-source",
				name: sourceName,
				url: sample.url,
				type: sourceType,
				category: sourceCategory,
				adapter: "preview",
				configuration,
				enabled: true,
				storyRenderer,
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
			},
		};
	}, [
		sample,
		sourceName,
		sourceCategory,
		sourceType,
		storyRenderer,
		configuration,
	]);

	if (!result.ok || !structure || !sample) return null;

	const fieldLabels: {
		key: keyof typeof structure.fieldsFound;
		label: string;
	}[] = [
		{ key: "title", label: t("source.structureField.title") },
		{ key: "description", label: t("source.structureField.description") },
		{
			key: "contentEncoded",
			label: t("source.structureField.contentEncoded"),
		},
		{ key: "images", label: t("source.structureField.images") },
		{ key: "author", label: t("source.structureField.author") },
		{ key: "publishedAt", label: t("source.structureField.publishedAt") },
		{ key: "categories", label: t("source.structureField.categories") },
	];
	const foundCount = fieldLabels.filter(
		(f) => structure.fieldsFound[f.key],
	).length;

	return (
		<div className="space-y-3 rounded border border-outline-variant bg-surface-container-low p-3">
			<p className="font-body text-body-sm text-on-surface">
				{t("source.structureTitle", {
					count: foundCount,
					total: fieldLabels.length,
				})}
			</p>
			<div className="flex flex-wrap gap-1.5">
				{fieldLabels.map((f) => (
					<span
						key={f.key}
						className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-label text-label-sm ${
							structure.fieldsFound[f.key]
								? "bg-primary-container text-on-primary-container"
								: "bg-surface-variant text-on-surface-variant"
						}`}
					>
						<span aria-hidden="true">
							{structure.fieldsFound[f.key] ? "✓" : "—"}
						</span>
						{f.label}
					</span>
				))}
			</div>
			<p className="font-body text-body-sm text-on-surface-variant">
				{t("source.structureBodyLength", {
					length: structure.contentSampleLength,
				})}
			</p>
			{/* Suggestion — applying it pre-selects the renderer + extraction. */}
			<div className="flex flex-wrap items-center gap-2">
				<span className="font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
					{t("source.structureSuggestion")}
				</span>
				<span className="inline-flex items-center gap-1.5 rounded bg-secondary-container px-2 py-0.5 font-mono text-mono-technical text-on-secondary-container">
					{t(`source.rendererName.${structure.suggestedRenderer}`, {
						defaultValue: structure.suggestedRenderer,
					})}
				</span>
				<button
					type="button"
					onClick={() =>
						onApplySuggestion(
							structure.suggestedRenderer,
							structure.suggestedExtraction,
						)
					}
					className="rounded border border-outline-variant px-2 py-0.5 font-label text-label-sm text-secondary transition-colors hover:border-primary hover:text-primary"
				>
					{t("source.structureApply")}
				</button>
			</div>
			{/* Live preview — the first sampled story through the selected renderer. */}
			<div className="border-t border-outline-variant pt-3">
				<p className="mb-2 font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
					{t("source.structurePreview")}
				</p>
				<div className="rounded bg-surface-container-low px-4 py-3">
					<p
						className="mb-2 font-headline text-headline-sm text-primary"
						dir={textDir(sample.title)}
					>
						{sample.title}
					</p>
					<StoryRendererHost
						body={sample.content}
						rawBody={sample.rawContent}
						dir={textDir(sample.content)}
						detail={previewDetail}
					/>
				</div>
			</div>
		</div>
	);
}
