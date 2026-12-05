import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { Icon } from "@/components/ui/Icon";
import type {
	CitationFallbackReason,
	CitationTargetFallback,
} from "@/features/gaming/citation-target.js";

/**
 * Honest fallback when a citation's exact passage cannot be verified in the
 * current cached note. It never highlights unrelated content: it explains why,
 * links to the trusted original Steam post, and shows the archived snapshot
 * excerpt retained in the stored analysis when available.
 */
export function CitationFallback({
	target,
}: {
	target: CitationTargetFallback;
}) {
	const { t } = useTranslation();
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const reduce =
			typeof window.matchMedia === "function" &&
			window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		element.scrollIntoView({
			behavior: reduce ? "auto" : "smooth",
			block: "center",
		});
		element.focus({ preventScroll: true });
	}, [target.reason, target.noteId]);

	const sourceUrl = target.citation?.url ?? target.snapshot?.url ?? null;
	const archived = target.snapshot?.contentText?.trim() ?? "";
	const title = target.citation?.title ?? target.snapshot?.title ?? "";

	return (
		<div
			ref={ref}
			tabIndex={-1}
			role="status"
			aria-labelledby="gaming-citation-fallback-title"
			className="mt-4 rounded-xl border border-outline-variant bg-surface-container-high p-4 focus:outline-2 focus:outline-offset-2 focus:outline-primary"
		>
			<p
				id="gaming-citation-fallback-title"
				className="flex items-center gap-2 font-label text-label-md text-on-surface"
			>
				<Icon name="info" className="text-base text-primary" />
				{t("gaming.aiCitationUnavailableTitle")}
			</p>
			<p className="mt-1 font-body text-body-sm text-on-surface-variant">
				{reasonMessage(target.reason, t)}
			</p>
			{title ? (
				<p className="mt-2 font-label text-label-sm text-on-surface">{title}</p>
			) : null}
			{sourceUrl ? (
				<a
					href={sourceUrl}
					target="_blank"
					rel="noreferrer noopener"
					className="mt-2 inline-block font-label text-label-sm text-primary underline"
				>
					{t("gaming.aiCitationOpenSource")}
				</a>
			) : null}
			{archived ? (
				<details className="mt-3 rounded-lg border border-outline-variant bg-surface-container-low p-3">
					<summary className="cursor-pointer font-label text-label-sm text-on-surface-variant">
						{t("gaming.aiCitationArchived")}
					</summary>
					<p className="mt-2 whitespace-pre-line font-body text-body-sm leading-relaxed text-on-surface-variant">
						{archived}
					</p>
				</details>
			) : null}
		</div>
	);
}

function reasonMessage(reason: CitationFallbackReason, t: TFunction): string {
	switch (reason) {
		case "missing-record":
			return t("gaming.aiCitationMissingRecord");
		case "wrong-identity":
			return t("gaming.aiCitationWrongIdentity");
		case "missing-citation":
			return t("gaming.aiCitationMissingCitation");
		case "missing-note":
			return t("gaming.aiCitationMissingNote");
		case "missing-snapshot":
			return t("gaming.aiCitationMissingSnapshot");
		case "edited-note":
			return t("gaming.aiCitationEdited");
		case "missing-anchor":
			return t("gaming.aiCitationMissingAnchor");
		case "ambiguous-anchor":
			return t("gaming.aiCitationAmbiguous");
		default:
			return t("gaming.aiCitationAmbiguous");
	}
}
