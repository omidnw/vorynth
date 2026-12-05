import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import type { TFunction } from "i18next";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { ApiException } from "@/lib/api/config";
import {
	fetchGamingIntelligenceStatus,
	generateGamingIntelligence,
} from "@/features/gaming/gaming-api.js";
import { citationReaderHref } from "@/features/gaming/citation-target.js";
import { GamingIntelligenceView } from "@/features/gaming/GamingIntelligenceView.js";
import type { GamingIntelligenceKind, GamingNote } from "@vorynth/types";

/**
 * Explicit AI patch-analysis controls (v1.8.4).
 *
 * Nothing here runs on mount: Brief / Summary / Compare are click-only, and
 * Compare defaults to the previous cached patch while letting the reader pick
 * an earlier baseline. Identical requests are cached/coalesced by the engine,
 * so a second click reopens the same cited record instead of spending tokens
 * again. The result is rendered by GamingIntelligenceView.
 */
export function GamingIntelligencePanel({
	appId,
	provider,
	notes,
	onRefresh,
	refreshing = false,
}: {
	appId: string;
	provider: string;
	notes: GamingNote[];
	onRefresh: () => void;
	refreshing?: boolean;
}) {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const [baselineId, setBaselineId] = useState("");

	const patchNotes = useMemo(
		() =>
			notes
				.filter((note) => note.kind === "patch")
				.slice()
				.sort(
					(a, b) => b.publishedAt - a.publishedAt || b.id.localeCompare(a.id),
				),
		[notes],
	);
	const earlier = patchNotes.slice(1);

	useEffect(() => {
		if (earlier.length === 0) {
			if (baselineId) setBaselineId("");
			return;
		}
		if (!earlier.some((note) => note.id === baselineId)) {
			setBaselineId(earlier[0]!.id);
		}
	}, [baselineId, earlier]);

	const status = useQuery({
		queryKey: ["gaming-intelligence-status"],
		queryFn: fetchGamingIntelligenceStatus,
		retry: false,
		staleTime: 30_000,
	});

	const mutation = useMutation({
		mutationFn: (kind: GamingIntelligenceKind) =>
			generateGamingIntelligence(
				appId,
				kind === "compare" ? { kind, baselineNoteId: baselineId } : { kind },
				provider,
			),
	});

	const available = status.data?.available === true;
	const generatingKind = mutation.isPending ? mutation.variables : null;
	const result = mutation.data;
	const errorText = mutation.isError ? describeError(mutation.error, t) : null;
	const desktopOnly =
		status.isError &&
		status.error instanceof ApiException &&
		status.error.status === 403;

	return (
		<section
			aria-labelledby="gaming-ai-title"
			className="mt-6 rounded-xl border border-outline-variant bg-surface-container-low p-4"
		>
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="min-w-0">
					<h4
						id="gaming-ai-title"
						className="flex items-center gap-2 font-label text-label-md uppercase tracking-widest text-on-surface-variant"
					>
						<Icon name="auto_awesome" className="text-base" />
						{t("gaming.aiPanelTitle")}
					</h4>
					<p className="mt-1 max-w-2xl font-body text-body-sm text-on-surface-variant">
						{t("gaming.aiPanelHint")}
					</p>
				</div>
			</div>

			{status.isLoading ? (
				<p className="mt-3 font-body text-body-sm text-on-surface-variant">
					{t("gaming.loading")}
				</p>
			) : desktopOnly ? (
				<p className="mt-3 font-body text-body-sm text-on-surface-variant">
					{t("gaming.aiDesktopOnly")}
				</p>
			) : status.isError ? (
				<p className="mt-3 font-body text-body-sm text-error">
					{t("gaming.aiError")}
				</p>
			) : !available ? (
				<div className="mt-3 rounded-lg border border-outline-variant bg-surface-container-high p-3">
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.aiNoModel")}
					</p>
					<Link
						to="/settings?section=settings-intelligence"
						className="mt-3 inline-block font-label text-label-sm text-primary underline"
					>
						{t("gaming.aiOpenSettings")}
					</Link>
				</div>
			) : patchNotes.length === 0 ? (
				<div className="mt-3 flex flex-col items-start gap-2">
					<p className="font-body text-body-sm text-on-surface-variant">
						{t("gaming.aiNoPatchNotes")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={onRefresh}
						disabled={refreshing}
					>
						{refreshing ? t("gaming.refreshing") : t("gaming.refresh")}
					</Button>
				</div>
			) : (
				<div className="mt-3 space-y-3">
					<div className="flex flex-wrap items-center gap-2">
						<GenerationButton
							icon="bolt"
							label={t("gaming.aiBrief")}
							hint={t("gaming.aiBriefHint")}
							active={generatingKind === "brief"}
							pending={mutation.isPending}
							onClick={() => mutation.mutate("brief")}
						/>
						<GenerationButton
							icon="article"
							label={t("gaming.aiSummary")}
							hint={t("gaming.aiSummaryHint")}
							active={generatingKind === "summary"}
							pending={mutation.isPending}
							onClick={() => mutation.mutate("summary")}
						/>
						<GenerationButton
							icon="compare_arrows"
							label={t("gaming.aiCompare")}
							hint={t("gaming.aiCompareHint")}
							active={generatingKind === "compare"}
							pending={mutation.isPending}
							disabled={earlier.length === 0 || !baselineId}
							onClick={() => mutation.mutate("compare")}
						/>
					</div>

					<div className="max-w-md">
						<p className="mb-1 font-label text-label-sm text-on-surface-variant">
							{t("gaming.aiBaselineLabel")}
						</p>
						<Select
							value={baselineId}
							onChange={setBaselineId}
							aria-label={t("gaming.aiBaselineLabel")}
							options={earlier.map((note) => ({
								value: note.id,
								label: `${note.title} · ${formatDate(note.publishedAt, i18n.language)}`,
							}))}
							placeholder={t("gaming.aiNoEarlier")}
							disabled={earlier.length === 0 || mutation.isPending}
						/>
						{earlier.length === 0 ? (
							<p className="mt-1 font-body text-body-sm text-on-tertiary-container">
								{t("gaming.aiNoEarlier")}
							</p>
						) : null}
					</div>

					{errorText ? (
						<div
							role="alert"
							className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-error/40 bg-surface-container-high p-3"
						>
							<p className="font-body text-body-sm text-error">{errorText}</p>
							<Button
								variant="secondary"
								size="sm"
								icon="refresh"
								onClick={() => mutation.mutate(mutation.variables ?? "brief")}
							>
								{t("gaming.retry")}
							</Button>
						</div>
					) : null}

					{result ? (
						<div className="border-t border-outline-variant pt-3">
							<p className="mb-2 font-mono text-[11px] text-on-tertiary-container">
								{kindLabel(result.kind, t)} ·{" "}
								{t("gaming.aiGeneratedAt", {
									when: formatDate(result.createdAt, i18n.language),
								})}
							</p>
							<GamingIntelligenceView
								payload={result.payload}
								onOpenCitation={(citation) =>
									navigate(
										citationReaderHref({
											provider: result.provider,
											appId: result.providerAppId,
											noteId: citation.noteId,
											recordId: result.id,
											n: citation.n,
										}),
									)
								}
							/>
						</div>
					) : null}
				</div>
			)}
		</section>
	);
}

function GenerationButton({
	icon,
	label,
	hint,
	active,
	pending,
	disabled,
	onClick,
}: {
	icon: string;
	label: string;
	hint: string;
	active: boolean;
	pending: boolean;
	disabled?: boolean;
	onClick: () => void;
}) {
	const { t } = useTranslation();
	return (
		<Button
			variant="secondary"
			size="sm"
			icon={icon}
			title={hint}
			onClick={onClick}
			disabled={pending || disabled}
		>
			{active ? t("gaming.aiGenerating") : label}
		</Button>
	);
}

function kindLabel(kind: GamingIntelligenceKind, t: TFunction): string {
	return kind === "brief"
		? t("gaming.aiBrief")
		: kind === "summary"
			? t("gaming.aiSummary")
			: t("gaming.aiCompare");
}

function describeError(err: unknown, t: TFunction): string {
	if (err instanceof ApiException) {
		if (err.code === "GAMING_LLM_UNAVAILABLE") return t("gaming.aiNoModel");
		if (err.code === "GAMING_NO_PATCH_NOTES") return t("gaming.aiNoPatchNotes");
		if (err.code === "GAMING_NO_EARLIER_PATCH") return t("gaming.aiNoEarlier");
		if (err.code === "GAMING_INVALID_BASELINE") return t("gaming.aiNoEarlier");
		if (err.code === "GAMING_INTELLIGENCE_NO_EVIDENCE") {
			return t("gaming.aiNoEvidence");
		}
	}
	return t("gaming.aiError");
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
