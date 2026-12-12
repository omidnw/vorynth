import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { DocsHelpButton } from "@/features/docs/DocsHelpButton.js";
import { GhostCard } from "@/components/ui/GhostCard";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { fetchGamingHistory } from "@/features/gaming/gaming-api.js";
import type {
	GamingIntelligenceKind,
	GamingIntelligenceListItem,
} from "@vorynth/types";

/**
 * Dedicated Gaming history (v1.8.4) — stored, cited Brief/Summary/Compare
 * records. It is reachable only from the Gaming overflow menu and reads only
 * the `gaming_intelligence` table; News/Archive/FTS history is never shown
 * here (and vice versa).
 */
export function GamingHistoryPage() {
	const { t, i18n } = useTranslation();
	const [game, setGame] = useState("");
	const [submittedGame, setSubmittedGame] = useState("");
	const [provider, setProvider] = useState("");
	const [kind, setKind] = useState("");

	useEffect(() => {
		const timer = setTimeout(() => setSubmittedGame(game.trim()), 300);
		return () => clearTimeout(timer);
	}, [game]);

	const history = useQuery({
		queryKey: ["gaming-history", submittedGame, provider, kind],
		queryFn: () =>
			fetchGamingHistory({
				game: submittedGame,
				provider,
				kind,
			}),
		retry: false,
	});

	const data = history.data;
	const items = data?.items ?? [];
	const providers = data?.providers ?? [];

	return (
		<section className="mx-auto w-full max-w-max-content-width px-gutter py-12">
			<header className="mb-8 flex flex-wrap items-start justify-between gap-4">
				<div className="min-w-0">
					<Link
						to="/gaming"
						className="mb-3 inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-widest text-on-surface-variant transition-colors hover:text-primary"
					>
						<Icon name="arrow_back" className="text-[16px]" />
						{t("gaming.aiGoToGaming")}
					</Link>
					<h2 className="flex items-center gap-3 font-headline text-headline-lg text-primary dark:text-primary-fixed">
						<Icon name="history" className="text-[32px]" />
						{t("gaming.aiHistoryTitle")}
					</h2>
					<p className="mt-2 max-w-2xl font-body text-body-md text-on-surface-variant">
						{t("gaming.aiHistoryHint")}
					</p>
				</div>
				<DocsHelpButton sectionId="gaming" />
			</header>

			<div className="mb-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
				<Input
					icon="search"
					value={game}
					onChange={(event) => setGame(event.target.value)}
					placeholder={t("gaming.aiFilterGamePlaceholder")}
					aria-label={t("gaming.aiFilterGame")}
				/>
				<Select
					value={provider}
					onChange={setProvider}
					aria-label={t("gaming.aiFilterProvider")}
					options={[
						{ value: "", label: t("gaming.filterAll") },
						...providers.map((value) => ({ value, label: value })),
					]}
				/>
				<Select
					value={kind}
					onChange={setKind}
					aria-label={t("gaming.aiFilterType")}
					options={[
						{ value: "", label: t("gaming.filterAll") },
						{ value: "brief", label: t("gaming.aiBrief") },
						{ value: "summary", label: t("gaming.aiSummary") },
						{ value: "compare", label: t("gaming.aiCompare") },
					]}
				/>
			</div>

			{history.isLoading ? (
				<p className="font-body text-body-md text-on-surface-variant">
					{t("gaming.loading")}
				</p>
			) : history.isError ? (
				<GhostCard className="flex flex-col items-start gap-3">
					<p className="font-body text-body-md text-error">
						{t("gaming.aiHistoryError")}
					</p>
					<Button
						variant="secondary"
						size="sm"
						icon="refresh"
						onClick={() => void history.refetch()}
					>
						{t("gaming.retry")}
					</Button>
				</GhostCard>
			) : items.length === 0 ? (
				<GhostCard className="flex flex-col items-center gap-3 text-center">
					<Icon
						name="history"
						className="text-[40px] text-on-tertiary-container"
					/>
					<h3 className="font-headline text-headline-md text-primary">
						{t("gaming.aiHistoryEmpty")}
					</h3>
					<p className="max-w-md font-body text-body-md text-on-surface-variant">
						{t("gaming.aiHistoryEmptyBody")}
					</p>
					<Link
						to="/gaming"
						className="inline-flex items-center gap-2 rounded border border-primary px-3 py-1.5 font-label text-label-sm uppercase tracking-wider text-primary transition-colors hover:bg-primary-container hover:text-on-primary-container"
					>
						<Icon name="sports_esports" className="text-[16px]" />
						{t("gaming.aiGoToGaming")}
					</Link>
				</GhostCard>
			) : (
				<ul className="space-y-2">
					{items.map((item) => (
						<li key={item.id}>
							<HistoryRow
								item={item}
								language={i18n.language}
								headlineFallback={t("gaming.aiHeadlineFallback")}
								latestLabel={(title, date) =>
									t("gaming.aiHistoryLatest", { title, date })
								}
							/>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

function HistoryRow({
	item,
	language,
	headlineFallback,
	latestLabel,
}: {
	item: GamingIntelligenceListItem;
	language: string;
	headlineFallback: string;
	latestLabel: (title: string, date: string) => string;
}) {
	const { t } = useTranslation();
	return (
		<Link
			to={`/gaming/history/${item.id}`}
			className="block rounded-xl border border-outline-variant bg-surface-container-low p-4 transition-colors hover:bg-surface-container-high"
		>
			<div className="flex flex-wrap items-center gap-2">
				<KindBadge kind={item.kind} />
				{item.scopeKind ? (
					<span className="rounded bg-surface-container-high px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-surface-variant">
						{item.scopeKind === "patch"
							? t("gaming.kindPatch")
							: item.scopeKind === "announcement"
								? t("gaming.kindAnnouncement")
								: item.scopeKind === "external"
									? t("gaming.kindExternal")
									: t("gaming.aiScopeNewest")}
					</span>
				) : null}
				<span className="font-mono text-[11px] text-on-tertiary-container">
					{item.gameTitle} · {item.provider}:{item.providerAppId}
				</span>
				<time
					dateTime={new Date(item.createdAt).toISOString()}
					className="font-mono text-[11px] text-on-tertiary-container"
				>
					{formatDate(item.createdAt, language)}
				</time>
			</div>
			<p className="mt-1 font-label text-label-md text-on-surface">
				{item.headline || headlineFallback}
			</p>
			<p className="mt-1 font-body text-body-sm text-on-surface-variant">
				{latestLabel(
					item.latest.title,
					formatDate(item.latest.publishedAt, language),
				)}
				{item.baseline ? (
					<>
						{" · "}
						{t("gaming.aiHistoryBaseline", {
							title: item.baseline.title,
							date: formatDate(item.baseline.publishedAt, language),
						})}
					</>
				) : null}
			</p>
		</Link>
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
