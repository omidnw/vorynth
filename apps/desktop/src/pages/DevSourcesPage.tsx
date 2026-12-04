import { useState } from "react";
import { Link } from "react-router-dom";
import {
	useMutation,
	useQuery,
	useQueryClient,
	useQueries,
} from "@tanstack/react-query";
import type {
	Article,
	ArticleDetail,
	Source,
	SourceRange,
} from "@vorynth/types";
import {
	fetchSources,
	fetchSourceArticles,
} from "@/features/sources/sources-api";
import { fetchRange } from "@/features/brief/brief-api";
import {
	fetchArticleInsight,
	generateArticleInsight,
} from "@/features/reader/reader-api";
import { StoryRendererHost } from "@/features/reader/StoryRendererHost";
import { useTextDirection } from "@/i18n";
import { Icon } from "@/components/ui/Icon";
import { DomainTag } from "@/components/ui/Badge";

/**
 * v1.8.3 — the per-source article endpoint defaults to a 7-day window when no
 * range is passed; the dev page wants the latest story the source KEEPS (its
 * fetch window), so map the source's window onto the closest fixed range.
 */
function rangeForWindow(days: number): SourceRange {
	if (days <= 1) return "day";
	if (days <= 7) return "week";
	if (days <= 30) return "month";
	return "year";
}

/**
 * Dev-only "one blog per source" page (v1.8.3).
 *
 * Reachable at /dev/sources in dev builds only (guarded by <DevOnly>). For
 * EVERY source it renders its LATEST collected article INLINE through the
 * source's own Story Renderer (so you can see whether the body renders
 * correctly) plus its AI insight card (or an honest "no insight yet"), with
 * "Article view" / "Insight view" links to the full pages. Today's brief is
 * listed BELOW as a secondary section (the full brief lives at /brief). A
 * testing harness, not a product page — plain strings, no i18n/docs
 * (dev-only, never shipped).
 */
export function DevSourcesPage() {
	const textDir = useTextDirection();
	const queryClient = useQueryClient();
	const { data: sources = [] } = useQuery({
		queryKey: ["dev", "sources"],
		queryFn: fetchSources,
	});
	const { data: brief } = useQuery({
		queryKey: ["dev", "brief"],
		queryFn: () => fetchRange("today"),
	});

	// One latest article per source (the "one blog") — queried within the
	// source's OWN fetch window (the endpoint defaults to 7 days otherwise,
	// which hides sources that publish less often).
	const articleQueries = useQueries({
		queries: sources.map((s) => ({
			queryKey: ["dev", "source-article", s.id],
			queryFn: () =>
				fetchSourceArticles(s.id, {
					range: rangeForWindow(s.fetchWindowDays ?? 7),
				}).then((r) => r.articles[0] ?? null),
			enabled: sources.length > 0,
		})),
	});
	const articles: { source: Source; article: Article | null }[] = sources.map(
		(s, i) => ({ source: s, article: articleQueries[i]?.data ?? null }),
	);

	// Read-only insight lookup per article (null = never analyzed).
	const insightQueries = useQueries({
		queries: articles.map(({ article }) => ({
			queryKey: ["dev", "article-insight", article?.id ?? "none"],
			queryFn: () => fetchArticleInsight(article!.id),
			enabled: Boolean(article),
		})),
	});

	// On-demand insight generation (POST /articles/:id/insight) — refreshes the
	// per-article insight query and the brief so the card flips to the insight.
	const [genError, setGenError] = useState<string | null>(null);
	const generateInsight = useMutation({
		mutationFn: (articleId: string) => generateArticleInsight(articleId),
		onMutate: () => setGenError(null),
		onSuccess: (_insight, articleId) => {
			queryClient.invalidateQueries({
				queryKey: ["dev", "article-insight", articleId],
			});
			queryClient.invalidateQueries({ queryKey: ["dev", "brief"] });
		},
		onError: (err) =>
			setGenError(
				err instanceof Error ? err.message : "insight generation failed",
			),
	});

	const withArticle = articles.filter((a) => a.article).length;
	const withInsight = insightQueries.filter((q) => q.data).length;

	return (
		<section className="mx-auto w-full max-w-max-content-width px-gutter py-12">
			<header className="mb-8">
				<h1 className="font-headline text-headline-lg text-primary">
					Dev — one blog per source
				</h1>
				<p className="mt-1 font-body text-body-md text-on-surface-variant">
					{articles.length} sources · {withArticle} with a story · {withInsight}{" "}
					with an insight. Each story below renders through its source's own
					Story Renderer. Not shipped.
				</p>
			</header>

			{/* ── One blog per source — inline renderer + insight preview ─────── */}
			<section className="mb-12">
				<h2 className="mb-3 flex items-center gap-2 font-headline text-headline-md text-primary">
					<Icon name="rss_feed" className="text-[24px]" />
					One blog per source ({articles.length})
				</h2>
				{articleQueries.length === 0 ? (
					<p className="font-body text-body-sm text-on-surface-variant">
						Loading sources…
					</p>
				) : (
					<div className="divide-y divide-outline-variant rounded border border-outline-variant bg-surface-container-low">
						{articles.map(({ source, article }, i) => {
							const insight = insightQueries[i]?.data;
							// The preview detail mirrors what the reader builds: the
							// full source row lets the Story Renderer resolve by
							// assignment / type and read source config (owner/repo…).
							const detail: ArticleDetail | null = article
								? {
										article,
										sourceName: source.name,
										sourceCategory: source.category,
										source,
									}
								: null;
							return (
								<div key={source.id} className="px-4 py-4">
									<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
										<span className="font-mono text-mono-technical text-on-tertiary-container">
											{i + 1}
										</span>
										<span className="font-label text-label-md text-on-surface">
											{source.name}
										</span>
										<DomainTag>{source.category}</DomainTag>
										<span className="font-label text-label-sm text-on-tertiary-container">
											{source.type} · renderer: {source.storyRenderer}
										</span>
										{source.status !== "active" ? (
											<span className="font-label text-label-sm text-warning">
												{source.status}
											</span>
										) : null}
										<span className="ms-auto flex items-center gap-2">
											{article ? (
												<Link
													to={`/articles/${article.id}`}
													className="rounded border border-outline-variant px-2 py-0.5 font-label text-label-sm text-secondary hover:border-primary hover:text-primary"
												>
													Article view
												</Link>
											) : null}
											{insight ? (
												<Link
													to={`/insights/${insight.id}`}
													className="rounded bg-primary-container px-2 py-0.5 font-label text-label-sm text-on-primary-container hover:brightness-110"
												>
													Insight view
												</Link>
											) : null}
										</span>
									</div>

									{/* Article body rendered by the source's Story Renderer. */}
									{article && detail ? (
										<div className="mt-3 rounded bg-surface-container-low px-4 py-3">
											<p
												className="mb-2 font-headline text-headline-sm text-primary"
												dir={textDir(article.title)}
											>
												{article.title}
											</p>
											{!article.content.trim() ? (
												<p className="mb-2 font-body text-body-sm text-warning">
													(empty body — check the source feed / extraction mode)
												</p>
											) : null}
											<StoryRendererHost
												body={article.content}
												rawBody={article.rawContent}
												dir={textDir(article.content)}
												detail={detail}
											/>
										</div>
									) : (
										<p className="mt-2 font-body text-body-sm text-on-tertiary-container">
											No articles in the {source.fetchWindowDays}d fetch window
											yet — the feed may not have published recently.
										</p>
									)}

									{/* AI insight card. */}
									{article ? (
										<div className="mt-3 rounded border border-outline-variant bg-surface-container-low px-4 py-3">
											<p className="mb-2 font-label text-label-sm uppercase tracking-widest text-on-tertiary-container">
												Insight
											</p>
											{insight ? (
												<div className="space-y-2 font-body text-body-md text-on-surface">
													<p>
														<span className="font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
															Summary:{" "}
														</span>
														{insight.summary}
													</p>
													<p>
														<span className="font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
															Why it matters:{" "}
														</span>
														{insight.significance}
													</p>
													<p>
														<span className="font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
															Impact:{" "}
														</span>
														{insight.impact}
													</p>
													<p>
														<span className="font-label text-label-sm uppercase tracking-wide text-on-surface-variant">
															Recommended action:{" "}
														</span>
														{insight.recommendedAction}
													</p>
												</div>
											) : (
												<div className="flex items-center gap-2">
													<p className="font-body text-body-sm text-on-tertiary-container">
														No insight yet.
													</p>
													<button
														type="button"
														onClick={() => generateInsight.mutate(article.id)}
														disabled={generateInsight.isPending}
														className="inline-flex items-center gap-1 rounded bg-primary-container px-2 py-0.5 font-label text-label-sm text-on-primary-container transition-colors hover:brightness-110 disabled:opacity-60"
													>
														<Icon name="auto_awesome" className="text-[14px]" />
														{generateInsight.isPending
															? "Generating…"
															: "Generate insight"}
													</button>
												</div>
											)}
											{genError ? (
												<p className="mt-2 font-body text-body-sm text-error">
													{genError}
												</p>
											) : null}
										</div>
									) : null}
								</div>
							);
						})}
					</div>
				)}
			</section>

			{/* ── Today's brief (secondary) ──────────────────────────────────── */}
			<section className="mb-10">
				<div className="mb-3 flex items-center justify-between gap-3">
					<h2 className="flex items-center gap-2 font-headline text-headline-md text-primary">
						<Icon name="today" className="text-[24px]" />
						Today's brief
					</h2>
					<Link
						to="/brief"
						className="inline-flex items-center gap-1 rounded bg-primary-container px-3 py-1.5 font-label text-label-sm text-on-primary-container transition-colors hover:brightness-110"
					>
						<Icon name="open_in_new" className="text-[14px]" />
						Open brief
					</Link>
				</div>
				{brief && brief.entries.length > 0 ? (
					<div className="divide-y divide-outline-variant rounded border border-outline-variant bg-surface-container-low">
						{brief.entries.map((e) => (
							<div
								key={e.article.id}
								className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
							>
								<span className="font-mono text-mono-technical text-on-tertiary-container">
									#{e.rank}
								</span>
								<Link
									to={`/articles/${e.article.id}`}
									className="min-w-0 flex-1 truncate font-label text-label-md text-on-surface hover:text-primary"
								>
									{e.article.title}
								</Link>
								<span className="hidden font-body text-body-sm text-on-surface-variant sm:block">
									{e.sourceNames.join(", ")}
								</span>
								<span className="flex items-center gap-2">
									<Link
										to={`/articles/${e.article.id}`}
										className="rounded border border-outline-variant px-2 py-0.5 font-label text-label-sm text-secondary hover:border-primary hover:text-primary"
									>
										Article
									</Link>
									{e.insight ? (
										<Link
											to={`/insights/${e.insight.id}`}
											className="rounded bg-primary-container px-2 py-0.5 font-label text-label-sm text-on-primary-container hover:brightness-110"
										>
											Insight
										</Link>
									) : (
										<button
											type="button"
											onClick={() => generateInsight.mutate(e.article.id)}
											disabled={generateInsight.isPending}
											className="rounded border border-outline-variant px-2 py-0.5 font-label text-label-sm text-secondary hover:border-primary hover:text-primary disabled:opacity-60"
										>
											Generate
										</button>
									)}
								</span>
							</div>
						))}
					</div>
				) : (
					<p className="font-body text-body-sm text-on-surface-variant">
						No stories in today's brief yet.
					</p>
				)}
			</section>
		</section>
	);
}
