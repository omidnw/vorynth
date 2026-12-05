import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { DocsHelpButton } from "@/features/docs/DocsHelpButton.js";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { fetchGamingHistoryEntry } from "@/features/gaming/gaming-api.js";
import { citationReaderHref } from "@/features/gaming/citation-target.js";
import { GamingIntelligenceView } from "@/features/gaming/GamingIntelligenceView.js";
import type { GamingIntelligenceKind } from "@vorynth/types";

/**
 * Reopen one stored Gaming intelligence record. The payload already contains
 * the exact sanitized source snapshots and baseline used at generation time, so
 * the cited Brief/Summary/Compare renders identically even if the origin note
 * was pruned later. Nothing here calls the model.
 */
export function GamingHistoryDetailPage() {
	const { id = "" } = useParams();
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();

	const entry = useQuery({
		queryKey: ["gaming-history-entry", id],
		queryFn: () => fetchGamingHistoryEntry(id),
		enabled: Boolean(id),
		retry: false,
	});

	if (entry.isLoading) {
		return (
			<section className="mx-auto w-full max-w-max-content-width px-gutter py-16">
				<div className="flex items-center justify-center gap-2 text-on-surface-variant">
					<Icon name="sync" className="animate-spin-reverse text-[18px]" />
					<span className="font-mono text-[11px] uppercase tracking-widest">
						{t("gaming.loading")}
					</span>
				</div>
			</section>
		);
	}

	if (entry.isError) {
		return (
			<section className="mx-auto w-full max-w-max-content-width px-gutter py-16">
				<GhostCard className="flex flex-col items-start gap-3">
					<p className="font-body text-body-md text-error">
						{t("gaming.aiHistoryError")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={() => void entry.refetch()}
					>
						{t("gaming.retry")}
					</Button>
				</GhostCard>
			</section>
		);
	}

	const record = entry.data;
	if (!record) {
		return (
			<section className="mx-auto w-full max-w-max-content-width px-gutter py-16">
				<GhostCard className="flex flex-col items-center gap-4 text-center">
					<Icon
						name="error_outline"
						className="text-[40px] text-on-tertiary-container"
					/>
					<h2 className="font-headline text-headline-md text-primary">
						{t("gaming.aiHistoryNotFound")}
					</h2>
					<p className="font-body text-body-md text-on-surface-variant">
						{t("gaming.aiHistoryNotFoundBody")}
					</p>
					<Button
						variant="secondary"
						icon="arrow_back"
						onClick={() => navigate("/gaming/history")}
					>
						{t("gaming.aiHistoryBack")}
					</Button>
				</GhostCard>
			</section>
		);
	}

	return (
		<section className="mx-auto w-full max-w-max-content-width px-gutter pb-32 pt-8">
			<header className="mb-8">
				<div className="mb-4 flex flex-wrap items-center justify-between gap-4">
					<Link
						to="/gaming/history"
						className="inline-flex items-center gap-2 font-label text-label-md uppercase text-on-surface-variant transition-colors hover:text-primary"
					>
						<Icon name="arrow_back" className="text-[18px]" />
						{t("gaming.aiHistoryBack")}
					</Link>
					<DocsHelpButton sectionId="gaming" />
				</div>
				<div className="mb-3 flex flex-wrap items-center gap-2">
					<KindBadge kind={record.kind} />
					<span className="font-mono text-[11px] text-on-tertiary-container">
						{record.gameTitle} · {record.provider}:{record.providerAppId}
					</span>
					<span className="font-mono text-[11px] text-on-tertiary-container">
						{t("gaming.aiGeneratedAt", {
							when: formatDate(record.createdAt, i18n.language),
						})}
					</span>
					<span className="font-mono text-[11px] text-on-tertiary-container">
						{t("gaming.aiLanguage", { language: record.language })}
					</span>
				</div>
				<h1 className="font-headline text-headline-lg text-primary dark:text-primary-fixed">
					{record.payload.headline || t("gaming.aiHeadlineFallback")}
				</h1>
				<div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-body text-body-sm text-on-surface-variant">
					<span>
						<span className="font-label text-label-sm text-primary">
							{t("gaming.aiLatestPatch")}
						</span>{" "}
						· {record.latest.title} ·{" "}
						{formatDate(record.latest.publishedAt, i18n.language)}
					</span>
					{record.baseline ? (
						<span>
							<span className="font-label text-label-sm text-secondary">
								{t("gaming.aiEarlierPatch")}
							</span>{" "}
							· {record.baseline.title} ·{" "}
							{formatDate(record.baseline.publishedAt, i18n.language)}
						</span>
					) : null}
				</div>
			</header>

			<GamingIntelligenceView
				payload={record.payload}
				onOpenCitation={(citation) =>
					navigate(
						citationReaderHref({
							provider: record.provider,
							appId: record.providerAppId,
							noteId: citation.noteId,
							recordId: record.id,
							n: citation.n,
						}),
					)
				}
			/>
		</section>
	);
}

function KindBadge({ kind }: { kind: GamingIntelligenceKind }) {
	const { t } = useTranslation();
	const label =
		kind === "brief"
			? t("gaming.aiBrief")
			: kind === "summary"
				? t("gaming.aiSummary")
				: t("gaming.aiCompare");
	const tone =
		kind === "brief"
			? "bg-primary-container text-on-primary-container"
			: kind === "summary"
				? "bg-secondary-container text-on-secondary-container"
				: "bg-surface-container-high text-on-surface-variant";
	return (
		<span
			className={`rounded px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider ${tone}`}
		>
			{label}
		</span>
	);
}

function formatDate(ms: number, language: string): string {
	try {
		return new Date(ms).toLocaleDateString(language, {
			year: "numeric",
			month: "short",
			day: "numeric",
		});
	} catch {
		return new Date(ms).toISOString().slice(0, 10);
	}
}
