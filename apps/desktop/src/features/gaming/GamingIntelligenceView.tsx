import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { CitedText } from "@/components/ui/CitedText";
import { Icon } from "@/components/ui/Icon";
import type {
	Citation,
	GamingChange,
	GamingCitation,
	GamingEvidenceKind,
	GamingIntelligencePayload,
	GamingIntelligencePoint,
} from "@vorynth/types";

/**
 * Safe renderer for a validated Gaming intelligence payload (v1.8.4).
 *
 * Inline `[N]` markers are rendered by the shared CitationChip as links to the
 * original Steam post, with the patch title/date in the tooltip. Every claim
 * carries an evidence badge (documented / inference / possible design intent),
 * and the AI-generated warning is always visible. No raw model HTML is ever
 * rendered.
 */
export function GamingIntelligenceView({
	payload,
	onOpenCitation,
}: {
	payload: GamingIntelligencePayload;
	/** In-app navigation to the exact cached patch-note passage. */
	onOpenCitation?: (citation: GamingCitation) => void;
}) {
	const { t, i18n } = useTranslation();
	const citations: Citation[] = payload.citations.map((citation) => ({
		n: citation.n,
		articleId: citation.noteId,
		title: citation.title,
		sourceName: `${citation.role === "baseline" ? t("gaming.aiEarlierPatch") : t("gaming.aiLatestPatch")} · ${citation.sourceLabel}`,
		url: citation.url,
		publishedAt: formatDate(citation.publishedAt, i18n.language),
	}));
	const byN = new Map(
		payload.citations.map((citation) => [citation.n, citation]),
	);
	const titleFormatter = (title: string) =>
		t("gaming.aiOpenCitedPassage", { title });
	const renderCited = (text: string): ReactNode => (
		<CitedText
			text={text}
			citations={citations}
			titleFormatter={titleFormatter}
			onCitationClick={
				onOpenCitation
					? (citation) => {
							const gamingCitation = byN.get(citation.n);
							if (gamingCitation) onOpenCitation(gamingCitation);
						}
					: undefined
			}
			citationLabelFormatter={(citation) =>
				t("gaming.aiOpenCitedPassage", { title: citation.title })
			}
			citationActionHint={t("gaming.aiCitationActionHint")}
		/>
	);

	return (
		<div className="space-y-4">
			<div
				role="note"
				className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container-high px-3 py-2"
			>
				<Icon name="auto_awesome" className="mt-0.5 text-[18px] text-primary" />
				<p className="font-body text-body-sm text-on-surface-variant">
					{t("gaming.aiGeneratedNotice")}
				</p>
			</div>

			{payload.comparison ? <ComparisonHeader payload={payload} /> : null}

			{payload.headline ? (
				<h3 className="font-headline text-headline-md leading-snug text-primary dark:text-primary-fixed">
					{renderCited(payload.headline)}
				</h3>
			) : null}

			{payload.summary ? (
				<p className="whitespace-pre-line font-body text-body-md leading-relaxed text-on-surface">
					{renderCited(payload.summary)}
				</p>
			) : null}

			{payload.changes.length > 0 ? (
				<section aria-label={t("gaming.aiChanges")} className="space-y-2">
					<h4 className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant">
						<Icon name="compare_arrows" className="text-base" />
						{t("gaming.aiChanges")}
					</h4>
					<p className="font-body text-body-sm text-on-tertiary-container">
						{t("gaming.aiInferredDirection")}
					</p>
					<div className="space-y-2">
						{payload.changes.map((change) => (
							<ChangeRow
								key={`${change.metric}-${change.before}-${change.after}`}
								change={change}
								renderCited={renderCited}
							/>
						))}
					</div>
				</section>
			) : null}

			<PointSection
				icon="tune"
				title={t("gaming.aiKeyPoints")}
				points={payload.points}
				renderCited={renderCited}
			/>
			<PointSection
				icon="sports_esports"
				title={t("gaming.aiImplications")}
				points={payload.implications}
				renderCited={renderCited}
			/>
			<PointSection
				icon="build"
				title={t("gaming.aiFixes")}
				points={payload.fixes}
				renderCited={renderCited}
			/>

			{payload.sources.length > 0 ? (
				<section aria-label={t("gaming.aiSources")} className="space-y-2">
					<h4 className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant">
						<Icon name="link" className="text-base" />
						{t("gaming.aiSources")}
					</h4>
					<ul className="space-y-2">
						{payload.sources.map((source) => (
							<li
								key={`${source.role}-${source.id}`}
								className="flex flex-wrap items-start gap-2 rounded-lg border border-outline-variant p-2"
							>
								<span className="rounded bg-surface-container-high px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-surface-variant">
									{source.role === "baseline"
										? t("gaming.aiEarlierPatch")
										: t("gaming.aiLatestPatch")}
								</span>
								<a
									href={source.url}
									target="_blank"
									rel="noreferrer noopener"
									className="min-w-0 flex-1 font-label text-label-md text-primary underline"
								>
									{source.title}
								</a>
								<span className="font-mono text-[11px] text-on-tertiary-container">
									{source.sourceLabel} ·{" "}
									{formatDate(source.publishedAt, i18n.language)}
								</span>
							</li>
						))}
					</ul>
				</section>
			) : null}
		</div>
	);
}

function ComparisonHeader({ payload }: { payload: GamingIntelligencePayload }) {
	const { t, i18n } = useTranslation();
	const latest = payload.sources.find((source) => source.role === "latest");
	const baseline = payload.sources.find((source) => source.role === "baseline");
	if (!latest || !baseline) return null;
	return (
		<div className="rounded-lg border border-outline-variant bg-surface-container-low p-3">
			<p className="font-label text-label-md uppercase tracking-widest text-on-surface-variant">
				{t("gaming.aiComparison")}
			</p>
			<div className="mt-1 grid gap-1 sm:grid-cols-2">
				<p className="font-body text-body-sm text-on-surface">
					<span className="font-label text-label-sm text-primary">
						{t("gaming.aiLatestPatch")}
					</span>{" "}
					· {latest.title} · {formatDate(latest.publishedAt, i18n.language)}
				</p>
				<p className="font-body text-body-sm text-on-surface">
					<span className="font-label text-label-sm text-secondary">
						{t("gaming.aiEarlierPatch")}
					</span>{" "}
					· {baseline.title} · {formatDate(baseline.publishedAt, i18n.language)}
				</p>
			</div>
		</div>
	);
}

function ChangeRow({
	change,
	renderCited,
}: {
	change: GamingChange;
	renderCited: (text: string) => ReactNode;
}) {
	const { t } = useTranslation();
	const unit = change.unit ? ` ${change.unit}` : "";
	return (
		<article className="rounded-lg border border-outline-variant p-3">
			<div className="flex flex-wrap items-center gap-2">
				<h5 className="font-label text-label-md text-on-surface">
					{change.metric}
				</h5>
				<EvidenceBadge evidence={change.evidence} />
				<DirectionChip direction={change.direction} />
			</div>
			<div className="mt-2 flex flex-wrap items-baseline gap-2 font-mono text-body-md text-on-surface">
				<span>
					{t("gaming.aiBefore")}:{" "}
					{change.before ? `${change.before}${unit}` : "—"}
				</span>
				<Icon name="arrow_forward" className="text-[16px]" />
				<span>
					{t("gaming.aiAfter")}: {change.after ? `${change.after}${unit}` : "—"}
				</span>
				{change.before === null || change.after === null ? (
					<span className="font-body text-body-sm text-on-tertiary-container">
						({t("gaming.aiMissingValue")})
					</span>
				) : null}
				{change.delta !== null ? (
					<span className="text-primary">
						({t("gaming.aiDelta")} {change.delta}
						{unit}
						{change.deltaPercent !== null
							? ` · ${signedPercent(change.deltaPercent)}`
							: ""}
						)
					</span>
				) : null}
			</div>
			<p className="mt-2 font-body text-body-md leading-relaxed text-on-surface">
				{renderCited(change.text)}
			</p>
		</article>
	);
}

function PointSection({
	icon,
	title,
	points,
	renderCited,
}: {
	icon: string;
	title: string;
	points: GamingIntelligencePoint[];
	renderCited: (text: string) => ReactNode;
}) {
	if (points.length === 0) return null;
	return (
		<section aria-label={title} className="space-y-2">
			<h4 className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant">
				<Icon name={icon} className="text-base" />
				{title}
			</h4>
			<ul className="space-y-2">
				{points.map((point, index) => (
					<li
						key={`${index}-${point.text.slice(0, 24)}`}
						className="flex items-start gap-2 rounded-lg border border-outline-variant p-2"
					>
						<EvidenceBadge evidence={point.evidence} />
						<p className="min-w-0 flex-1 font-body text-body-md leading-relaxed text-on-surface">
							{renderCited(point.text)}
						</p>
					</li>
				))}
			</ul>
		</section>
	);
}

function EvidenceBadge({ evidence }: { evidence: GamingEvidenceKind }) {
	const { t } = useTranslation();
	const { label, className } = evidenceStyle(evidence, t);
	return (
		<span
			className={`shrink-0 rounded px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider ${className}`}
		>
			{label}
		</span>
	);
}

function DirectionChip({
	direction,
}: {
	direction: GamingChange["direction"];
}) {
	const { t } = useTranslation();
	const label =
		direction === "buff"
			? t("gaming.aiDirectionBuff")
			: direction === "nerf"
				? t("gaming.aiDirectionNerf")
				: direction === "mixed"
					? t("gaming.aiDirectionMixed")
					: direction === "neutral"
						? t("gaming.aiDirectionNeutral")
						: t("gaming.aiDirectionUnknown");
	const tone =
		direction === "buff"
			? "text-primary"
			: direction === "nerf"
				? "text-error"
				: "text-on-surface-variant";
	return (
		<span
			className={`rounded border border-outline-variant px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider ${tone}`}
		>
			{label}
		</span>
	);
}

function evidenceStyle(
	evidence: GamingEvidenceKind,
	t: TFunction,
): { label: string; className: string } {
	if (evidence === "fact") {
		return {
			label: t("gaming.aiEvidenceFact"),
			className: "bg-primary-container text-on-primary-container",
		};
	}
	if (evidence === "design-intent") {
		return {
			label: t("gaming.aiEvidenceDesign"),
			className: "bg-surface-container-high text-on-surface-variant",
		};
	}
	return {
		label: t("gaming.aiEvidenceInference"),
		className: "bg-secondary-container text-on-secondary-container",
	};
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

function signedPercent(value: number): string {
	return `${value > 0 ? "+" : ""}${value}%`;
}
