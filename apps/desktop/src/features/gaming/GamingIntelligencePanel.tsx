import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import type { TFunction } from "i18next";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { ApiException } from "@/lib/api/config";
import { fetchJob } from "@/features/jobs/jobs-api.js";
import {
	fetchGamingHistoryEntry,
	fetchGamingIntelligenceStatus,
	startGamingIntelligenceJob,
} from "@/features/gaming/gaming-api.js";
import { citationReaderHref } from "@/features/gaming/citation-target.js";
import { GamingIntelligenceView } from "@/features/gaming/GamingIntelligenceView.js";
import type {
	GamingIntelligenceKind,
	GamingIntelligenceRecord,
	GamingNote,
	GamingNoteKind,
} from "@vorynth/types";

export type IntelligenceScope = GamingNoteKind | "all";

/**
 * Explicit AI patch-analysis controls (v1.8.4; jobs + note scope in v1.8.5).
 *
 * Nothing here runs on mount: Brief / Summary / Compare are click-only. All
 * three follow the reader's chosen Covers scope — "Brief (Announcements)"
 * analyses the newest cached announcement, "Brief (Newest note)" the newest
 * note of any type. Compare opens two pickers so the reader chooses the first
 * note and the note it is compared against, both inside that scope (mixed
 * types are allowed but flagged as rarely meaningful). Each click starts a visible
 * `gaming` background job, so a slow provider never blocks the reader; the
 * stored, cited record is reopened when the job finishes.
 */
export function GamingIntelligencePanel({
	appId,
	provider,
	notes,
	scope,
	focusRecordId,
	onRefresh,
	refreshing = false,
}: {
	appId: string;
	provider: string;
	notes: GamingNote[];
	/** The reader's active note-type filter (Brief/Summary follow it). */
	scope: IntelligenceScope;
	/** Open this stored history record and restore its scope/sides. */
	focusRecordId?: string | null;
	onRefresh: () => void;
	refreshing?: boolean;
}) {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const [selectedScope, setSelectedScope] = useState<IntelligenceScope>(scope);
	const [latestId, setLatestId] = useState("");
	const [baselineId, setBaselineId] = useState("");
	const [jobId, setJobId] = useState<string | null>(null);
	const [activeKind, setActiveKind] = useState<GamingIntelligenceKind | null>(
		null,
	);
	const [recordId, setRecordId] = useState<string | null>(null);
	const [failure, setFailure] = useState<string | null>(null);
	const [lastRequest, setLastRequest] = useState<{
		kind: GamingIntelligenceKind;
		latestNoteId?: string;
		baselineNoteId?: string;
		noteKind: IntelligenceScope;
		regenerate?: boolean;
	} | null>(null);
	const appliedFocusRecord = useRef<string | null>(null);

	// The reader's note filter seeds the selector; the user can then choose a
	// different scope without changing the reading list. Default is "all",
	// which analyses the NEWEST cached note of any type.
	useEffect(() => {
		setSelectedScope(scope);
	}, [scope]);

	const scopeNotes = useMemo(
		() =>
			notes
				.filter(
					(note) => selectedScope === "all" || note.kind === selectedScope,
				)
				.slice()
				.sort(
					(a, b) => b.publishedAt - a.publishedAt || b.id.localeCompare(a.id),
				),
		[notes, selectedScope],
	);
	const scopeTarget = scopeNotes[0] ?? null;
	const compareReady = scopeNotes.length >= 2;

	// Compare has two independent sides. Both stay inside the chosen scope, and
	// they can never be the same note; the defaults are the two newest.
	useEffect(() => {
		const ids = scopeNotes.map((note) => note.id);
		setLatestId((current) =>
			current && ids.includes(current) ? current : (ids[0] ?? ""),
		);
		setBaselineId((current) => {
			if (current && ids.includes(current)) return current;
			return ids[1] ?? ids[0] ?? "";
		});
	}, [scopeNotes]);

	const chooseLatest = (id: string) => {
		setLatestId(id);
		if (baselineId === id) {
			setBaselineId(scopeNotes.find((note) => note.id !== id)?.id ?? "");
		}
	};

	const chooseBaseline = (id: string) => {
		setBaselineId(id);
		if (latestId === id) {
			setLatestId(scopeNotes.find((note) => note.id !== id)?.id ?? "");
		}
	};

	// A new game/scope starts a clean panel, or reopens the history record a
	// citation click carried in.
	useEffect(() => {
		setJobId(null);
		setRecordId(focusRecordId ?? null);
		setFailure(null);
		setActiveKind(null);
		setLastRequest(null);
	}, [appId, provider, focusRecordId]);

	const status = useQuery({
		queryKey: ["gaming-intelligence-status"],
		queryFn: fetchGamingIntelligenceStatus,
		retry: false,
		staleTime: 30_000,
	});

	const start = useMutation({
		mutationFn: (input: {
			kind: GamingIntelligenceKind;
			latestNoteId?: string;
			baselineNoteId?: string;
			noteKind: IntelligenceScope;
			regenerate?: boolean;
		}) => startGamingIntelligenceJob(appId, input, provider),
		onMutate: (input) => {
			setFailure(null);
			setRecordId(null);
			setActiveKind(input.kind);
			setLastRequest(input);
		},
		onSuccess: (job) => {
			setJobId(job.id);
		},
		onError: (err) => {
			setFailure(errorCode(err));
			setActiveKind(null);
		},
	});

	const job = useQuery({
		queryKey: ["gaming-intelligence-job", jobId],
		queryFn: () => fetchJob(jobId ?? ""),
		enabled: Boolean(jobId),
		refetchInterval: (query) => {
			const data = query.state.data;
			const running =
				data &&
				"status" in data &&
				(data.status === "queued" || data.status === "running");
			return running ? 1500 : false;
		},
	});

	useEffect(() => {
		const data = job.data;
		if (!data || !("status" in data)) return;
		if (data.status === "error") {
			setFailure(data.error || "GAMING_INTELLIGENCE_FAILED");
			setJobId(null);
			setActiveKind(null);
			return;
		}
		if (data.status === "done") {
			const result = data.result as { recordId?: unknown } | null;
			const id =
				result && typeof result.recordId === "string" ? result.recordId : null;
			if (id) setRecordId(id);
			setJobId(null);
			setActiveKind(null);
		}
	}, [job.data]);

	const record = useQuery({
		queryKey: ["gaming-intelligence-record", recordId],
		queryFn: () => fetchGamingHistoryEntry(recordId ?? ""),
		enabled: Boolean(recordId),
		retry: false,
	});

	// A focused history record selects the exact settings it was generated
	// with, so the page shows the same scope and compare sides.
	useEffect(() => {
		const stored = record.data;
		if (!focusRecordId || !stored || stored.id !== focusRecordId) return;
		if (appliedFocusRecord.current === stored.id) return;
		appliedFocusRecord.current = stored.id;
		setSelectedScope(stored.payload.scopeKind ?? "all");
		setLatestId(stored.payload.comparison?.latestNoteId ?? stored.latest.id);
		setBaselineId(
			stored.payload.comparison?.baselineNoteId ?? stored.baseline?.id ?? "",
		);
	}, [record.data, focusRecordId]);

	const jobData = job.data && "status" in job.data ? job.data : null;
	const jobRunning =
		start.isPending ||
		Boolean(
			jobData && (jobData.status === "queued" || jobData.status === "running"),
		);
	const pending = jobRunning || record.isFetching;
	const generatingKind = jobRunning ? activeKind : null;
	const result: GamingIntelligenceRecord | null = record.data ?? null;
	const available = status.data?.available === true;
	const errorText = failure ? describeGamingError(failure, t) : null;
	const desktopOnly =
		status.isError &&
		status.error instanceof ApiException &&
		status.error.status === 403;
	const scopeLabel = scopeName(selectedScope, t);
	const canBrief = scopeNotes.length > 0;

	const run = (kind: GamingIntelligenceKind) => {
		start.mutate({
			kind,
			...(kind === "compare" && latestId ? { latestNoteId: latestId } : {}),
			...(kind === "compare" && baselineId
				? { baselineNoteId: baselineId }
				: {}),
			noteKind: selectedScope,
		});
	};

	// Regenerate the exact analysis on screen: same kind, scope and sides, but
	// with a fresh model run stored as a new history entry.
	const regenerate = () => {
		if (!result) return;
		start.mutate({
			kind: result.kind,
			latestNoteId: result.payload.comparison?.latestNoteId ?? result.latest.id,
			baselineNoteId:
				result.payload.comparison?.baselineNoteId ??
				result.baseline?.id ??
				undefined,
			noteKind: result.payload.scopeKind ?? "all",
			regenerate: true,
		});
	};

	return (
		<section
			aria-labelledby="gaming-ai-title"
			className="mt-4 rounded-xl border border-outline-variant bg-surface-container-low p-4"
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
			) : notes.length === 0 ? (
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
					<div className="max-w-md space-y-1">
						<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
							{t("gaming.aiCoversLabel")}
						</p>
						<Select
							value={selectedScope}
							onChange={(value) => setSelectedScope(value as IntelligenceScope)}
							aria-label={t("gaming.aiCoversLabel")}
							options={[
								{ value: "all", label: t("gaming.aiScopeNewest") },
								{ value: "patch", label: t("gaming.kindPatch") },
								{
									value: "announcement",
									label: t("gaming.kindAnnouncement"),
								},
								{ value: "external", label: t("gaming.kindExternal") },
							]}
							disabled={pending}
						/>
						<p className="font-body text-body-sm text-on-surface-variant">
							{scopeTarget
								? t("gaming.aiWillAnalyze", {
										title: scopeTarget.title,
										date: formatDate(scopeTarget.publishedAt, i18n.language),
									})
								: t("gaming.aiScopeEmpty", { scope: scopeLabel })}
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<GenerationButton
							icon="bolt"
							label={t("gaming.aiBriefScoped", { scope: scopeLabel })}
							hint={t("gaming.aiBriefHint")}
							active={generatingKind === "brief"}
							pending={pending}
							disabled={!canBrief}
							onClick={() => run("brief")}
						/>
						<GenerationButton
							icon="article"
							label={t("gaming.aiSummaryScoped", { scope: scopeLabel })}
							hint={t("gaming.aiSummaryHint")}
							active={generatingKind === "summary"}
							pending={pending}
							disabled={!canBrief}
							onClick={() => run("summary")}
						/>
						<GenerationButton
							icon="compare_arrows"
							label={t("gaming.aiCompare")}
							hint={t("gaming.aiCompareHint")}
							active={generatingKind === "compare"}
							pending={pending}
							disabled={!compareReady || !latestId || !baselineId}
							onClick={() => run("compare")}
						/>
					</div>
					<div className="max-w-xl space-y-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-3">
						<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
							{t("gaming.aiCompareSides")}
						</p>
						<div className="grid gap-2 sm:grid-cols-2">
							<div>
								<p className="mb-1 font-label text-label-sm text-on-surface-variant">
									{t("gaming.aiLatestLabel")}
								</p>
								<Select
									value={latestId}
									onChange={chooseLatest}
									aria-label={t("gaming.aiLatestLabel")}
									options={scopeNotes.map((note) => ({
										value: note.id,
										label: `${note.title} · ${formatDate(note.publishedAt, i18n.language)}`,
									}))}
									disabled={scopeNotes.length === 0 || pending}
								/>
							</div>
							<div>
								<p className="mb-1 font-label text-label-sm text-on-surface-variant">
									{t("gaming.aiBaselineLabel")}
								</p>
								<Select
									value={baselineId}
									onChange={chooseBaseline}
									aria-label={t("gaming.aiBaselineLabel")}
									options={scopeNotes.map((note) => ({
										value: note.id,
										label: `${note.title} · ${formatDate(note.publishedAt, i18n.language)}`,
									}))}
									disabled={scopeNotes.length === 0 || pending}
								/>
							</div>
						</div>
						{!compareReady ? (
							<p className="font-body text-body-sm text-on-tertiary-container">
								{t("gaming.aiNoEarlier")}
							</p>
						) : selectedScope === "all" ? (
							<p className="flex items-start gap-1.5 font-body text-body-sm text-on-tertiary-container">
								<Icon name="info" className="mt-0.5 shrink-0 text-[14px]" />
								<span>{t("gaming.aiCompareMixedTip")}</span>
							</p>
						) : null}
					</div>

					{jobRunning && jobData ? (
						<div
							role="status"
							className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-container-high p-3"
						>
							<Icon
								name="sync"
								className="animate-spin-reverse text-[16px] text-secondary"
							/>
							<p className="font-body text-body-sm text-on-surface-variant">
								{jobData.progress.message || t("gaming.aiGenerating")}
							</p>
						</div>
					) : null}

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
								onClick={() => {
									if (lastRequest) start.mutate(lastRequest);
								}}
								disabled={!lastRequest}
							>
								{t("gaming.retry")}
							</Button>
						</div>
					) : null}

					{result ? (
						<div className="border-t border-outline-variant pt-3">
							<div className="mb-2 flex flex-wrap items-center justify-between gap-2">
								<p className="font-mono text-[11px] text-on-tertiary-container">
									{kindLabel(result.kind, t)}
									{result.payload.scopeKind
										? ` (${scopeName(result.payload.scopeKind, t)})`
										: ""}{" "}
									·{" "}
									{t("gaming.aiGeneratedAt", {
										when: formatDate(result.createdAt, i18n.language),
									})}
								</p>
								<Button
									variant="ghost"
									size="sm"
									icon="refresh"
									onClick={regenerate}
									disabled={pending}
									title={t("gaming.aiRegenerateHint")}
								>
									{t("gaming.aiRegenerate")}
								</Button>
							</div>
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

/** Human label for a note-type scope. */
export function scopeName(scope: IntelligenceScope, t: TFunction): string {
	return scope === "patch"
		? t("gaming.kindPatch")
		: scope === "announcement"
			? t("gaming.kindAnnouncement")
			: scope === "external"
				? t("gaming.kindExternal")
				: t("gaming.aiScopeNewest");
}

function kindLabel(kind: GamingIntelligenceKind, t: TFunction): string {
	return kind === "brief"
		? t("gaming.aiBrief")
		: kind === "summary"
			? t("gaming.aiSummary")
			: t("gaming.aiCompare");
}

/** Map an engine/job error code to a localized explanation. */
function describeGamingError(code: string, t: TFunction): string {
	switch (code) {
		case "GAMING_LLM_UNAVAILABLE":
			return t("gaming.aiNoModel");
		case "GAMING_NO_PATCH_NOTES":
			return t("gaming.aiNoPatchNotes");
		case "GAMING_NO_EARLIER_PATCH":
			return t("gaming.aiNoEarlier");
		case "GAMING_INVALID_LATEST":
		case "GAMING_INVALID_BASELINE":
			return t("gaming.aiInvalidSelection");
		case "GAMING_INTELLIGENCE_NO_EVIDENCE":
			return t("gaming.aiNoEvidence");
		case "GAMING_INTELLIGENCE_INVALID":
			return t("gaming.aiInvalid");
		case "LLM_AUTH_FAILED":
			return t("llmError.authFailed");
		case "LLM_RATE_LIMITED":
			return t("llmError.rateLimited");
		case "LLM_OVERLOADED":
			return t("llmError.overloaded");
		case "LLM_TIMEOUT":
			return t("llmError.timeout");
		case "LLM_UNREACHABLE":
			return t("llmError.unreachable");
		default:
			return t("gaming.aiError");
	}
}

function errorCode(err: unknown): string {
	if (err instanceof ApiException && err.code) return err.code;
	return "GAMING_INTELLIGENCE_FAILED";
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
