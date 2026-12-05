import { useState, type ReactNode } from "react";
import type { Citation } from "@vorynth/types";
import { useTextDirection } from "@/i18n";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

/**
 * Render LLM text that contains `[N]` citation markers as rich prose with
 * hoverable citation chips.
 *
 * Each `[N]` becomes a superscript chip that, on hover, shows a tooltip with
 * the source story's title + source name; clicking opens the original article
 * URL in a new tab.
 *
 * If a `[N]` doesn't resolve to a known citation, it's rendered as plain text
 * so the prose stays readable.
 */
export function CitedText({
	text,
	citations,
	className,
	titleFormatter = (title: string) => `Open: ${title}`,
	onCitationClick,
	citationLabelFormatter,
	citationActionHint,
}: {
	text: string;
	citations: Citation[];
	className?: string;
	/** Build each citation link's accessible title from its title. Callers pass
	 *  `t("search.openCitation", { title })` — the default keeps the English
	 *  fallback for callers that aren't wired to translations yet. */
	titleFormatter?: (title: string) => string;
	/** When provided, a citation is an in-app action (e.g. open the exact
	 *  cached patch-note passage) instead of an external Steam/article link. */
	onCitationClick?: (citation: Citation) => void;
	/** Accessible name for the in-app citation action. */
	citationLabelFormatter?: (citation: Citation) => string;
	/** Tooltip action line; defaults to the external-link wording. */
	citationActionHint?: string;
}) {
	const byN = new Map(citations.map((c) => [c.n, c]));
	const parts = parseCitedText(text, byN);
	const textDir = useTextDirection();
	const dir = textDir(text);

	return (
		<span className={className} dir={dir}>
			{parts.map((part, i) => {
				if (part.kind === "text") {
					return <span key={i}>{part.value}</span>;
				}
				return (
					<CitationChip
						key={i}
						n={part.n}
						citation={part.citation ?? null}
						dir={dir}
						titleFormatter={titleFormatter}
						onCitationClick={onCitationClick}
						citationLabelFormatter={citationLabelFormatter}
						citationActionHint={citationActionHint}
					/>
				);
			})}
		</span>
	);
}

type Part =
	| { kind: "text"; value: string }
	| { kind: "cite"; n: number; citation: Citation | null };

/** Matches `[1]`, `[12]`, `[1,3]`, `[1, 3, 5]`, etc. anywhere in text. */
const CITE_RE = /\[(\d[\d\s,]*)\]/g;

/**
 * Parse text into a flat list of prose/cite parts. A single bracket group like
 * `[1,3,5]` expands into three consecutive cite parts (one chip per number),
 * so each cited source gets its own hoverable chip.
 */
function parseCitedText(text: string, byN: Map<number, Citation>): Part[] {
	const parts: Part[] = [];
	let last = 0;
	for (const m of text.matchAll(CITE_RE)) {
		const inner = m[1];
		if (!inner) continue;
		const start = m.index ?? 0;
		if (start > last) {
			parts.push({ kind: "text", value: text.slice(last, start) });
		}
		const nums = inner
			.split(",")
			.map((s) => Number(s.trim()))
			.filter((n) => Number.isInteger(n) && n >= 1);
		for (const n of nums) {
			parts.push({ kind: "cite", n, citation: byN.get(n) ?? null });
		}
		last = start + m[0].length;
	}
	if (last < text.length) {
		parts.push({ kind: "text", value: text.slice(last) });
	}
	return parts;
}

function CitationChip({
	n,
	citation,
	dir,
	titleFormatter,
	onCitationClick,
	citationLabelFormatter,
	citationActionHint,
}: {
	n: number;
	citation: Citation | null;
	dir: "ltr" | "rtl";
	titleFormatter: (title: string) => string;
	onCitationClick?: (citation: Citation) => void;
	citationLabelFormatter?: (citation: Citation) => string;
	citationActionHint?: string;
}) {
	const [hovered, setHovered] = useState(false);
	const textDir = useTextDirection();

	// Unresolved citation (model invented a number) — render as muted text.
	if (!citation) {
		return (
			<sup className="px-0.5 font-mono text-[10px] text-on-tertiary-container">
				[{n}]
			</sup>
		);
	}

	const chipClass =
		"mx-0.5 inline-flex items-center rounded bg-secondary-container px-1 font-mono text-[10px] font-semibold text-on-secondary-container no-underline transition-colors hover:bg-secondary hover:text-on-secondary";
	const chipContent = (
		<>
			{n}
			{/* In RTL prose the icon sits LEFT of the number — flip the gap. */}
			<Icon
				name="open_in_new"
				className={cn("text-[10px]", dir === "rtl" ? "mr-0.5" : "ml-0.5")}
			/>
		</>
	);
	const actionHint = citationActionHint ?? "Click to open source →";

	return (
		<span
			className="relative inline-flex"
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
		>
			{onCitationClick ? (
				<button
					type="button"
					onClick={() => onCitationClick(citation)}
					className={chipClass}
					title={titleFormatter(citation.title)}
					aria-label={
						citationLabelFormatter?.(citation) ?? titleFormatter(citation.title)
					}
				>
					{chipContent}
				</button>
			) : (
				<a
					href={citation.url}
					target="_blank"
					rel="noreferrer"
					className={chipClass}
					title={titleFormatter(citation.title)}
				>
					{chipContent}
				</a>
			)}

			{hovered ? (
				<span
					role="tooltip"
					// The card follows the citation title's own direction — an English
					// title stays LTR, a translated/Persian title renders RTL.
					dir={textDir(citation.title)}
					className="pointer-events-none absolute bottom-full start-1/2 z-50 mb-2 w-64 -translate-x-1/2 rtl:translate-x-1/2 rounded border border-outline-variant bg-surface-container-lowest p-3 text-start shadow-lg"
				>
					<span className="block font-label text-label-sm uppercase tracking-wide text-secondary">
						{citation.sourceName}
					</span>
					<span className="mt-1 block font-body text-body-md text-on-surface">
						{citation.title}
					</span>
					{citation.publishedAt ? (
						<span className="mt-1 block font-mono text-[10px] text-on-tertiary-container">
							{citation.publishedAt}
						</span>
					) : null}
					<span className="mt-2 block font-mono text-[10px] uppercase tracking-widest text-primary">
						{actionHint}
					</span>
				</span>
			) : null}
		</span>
	);
}

/** Helper to render a list of citations as a footer "Sources" block. */
export function CitationList({
	citations,
}: {
	citations: Citation[];
}): ReactNode {
	if (citations.length === 0) return null;
	return (
		<div className="mt-4 space-y-2">
			<p className="font-label text-label-sm uppercase tracking-widest text-on-surface-variant">
				Sources
			</p>
			<ol className="space-y-1">
				{citations.map((c) => (
					<li key={c.n} className="flex items-start gap-2">
						<span className="font-mono text-[11px] text-secondary">
							[{c.n}]
						</span>
						<a
							href={c.url}
							target="_blank"
							rel="noreferrer"
							className="font-body text-body-md text-on-surface hover:text-primary hover:underline"
						>
							{c.title}
							<span className="ms-2 font-mono text-[11px] text-on-tertiary-container">
								{c.sourceName}
							</span>
						</a>
					</li>
				))}
			</ol>
		</div>
	);
}
