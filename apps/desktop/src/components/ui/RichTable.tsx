import { useEffect, useRef, useState } from "react";
import type { MarkdownTable } from "@vorynth/tables";
import { tableToDocx, tableToXlsx } from "@vorynth/tables";
import { useTranslation } from "react-i18next";
import { downloadBlob } from "@/features/media/attribution";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";
import { Reveal } from "./Reveal";
import { Tooltip } from "./Tooltip";

/**
 * RichTable (v1.8.4) — a markdown pipe-block table rendered as a real HTML
 * `<table>` (the `.rich-content table` CSS supplies borders + uppercase header),
 * with a per-table download menu: real Excel (.xlsx) and Word (.docx) files,
 * generated locally from the parsed rows via `@vorynth/tables`.
 *
 * The stored body stays canonical (R-A05) — this component is presentation +
 * export only. It renders cells as plain text (the pipe-block extraction
 * already flattened any markup); `dir` is inherited from the reader so RTL
 * bodies lay out correctly.
 */
export function RichTable({
	table,
	dir,
	exportName = "table",
}: {
	table: MarkdownTable;
	dir?: string;
	/** Filename base for downloads — the article title when known. */
	exportName?: string;
}) {
	const { t } = useTranslation();
	const [menuOpen, setMenuOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);

	// Close the menu on outside click / Escape — same pattern as Select.
	useEffect(() => {
		if (!menuOpen) return;
		const onDown = (e: MouseEvent) => {
			if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setMenuOpen(false);
		};
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [menuOpen]);

	const slug =
		exportName
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-") || "table";

	const download = (kind: "xlsx" | "docx") => {
		const bytes = kind === "xlsx" ? tableToXlsx(table) : tableToDocx(table);
		// `new Uint8Array(bytes)` re-copies into a plain ArrayBuffer so the Blob
		// constructor accepts it across TS lib versions (fflate may return
		// ArrayBufferLike).
		downloadBlob(
			new Blob([new Uint8Array(bytes)], {
				type:
					kind === "xlsx"
						? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
						: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
			}),
			`${slug}.${kind}`,
		);
		setMenuOpen(false);
	};

	return (
		<div
			ref={menuRef}
			className={cn(
				"group relative my-4 overflow-x-auto rounded-lg border border-outline-variant",
			)}
			dir={dir}
		>
			{/* Per-table download control (R-D07: icon button needs an accessible
			    name; R-D08: the menu animates via Reveal). */}
			<div className="sticky end-0 top-0 z-10 flex justify-end p-1.5">
				<Tooltip label={t("tableExport.downloadTable")}>
					<button
						type="button"
						aria-label={t("tableExport.downloadTable")}
						onClick={() => setMenuOpen((v) => !v)}
						className="inline-flex items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest p-1.5 text-on-surface-variant opacity-100 shadow-sm transition-colors hover:border-secondary hover:text-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
					>
						<Icon name="file_download" className="text-[16px]" />
					</button>
				</Tooltip>
				<Reveal
					open={menuOpen}
					enter="animate-scale-in"
					exit="animate-scale-out"
					className="absolute top-10 z-20 w-48 rounded-lg border border-outline-variant bg-surface-container-lowest p-1 shadow-xl"
				>
					<div className="space-y-0.5">
						<button
							type="button"
							onClick={() => download("xlsx")}
							className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start font-body text-body-sm text-on-surface transition-colors hover:bg-surface-container-high hover:text-primary"
						>
							<Icon name="grid_on" className="text-[16px] text-secondary" />
							<span>{t("tableExport.excel")}</span>
						</button>
						<button
							type="button"
							onClick={() => download("docx")}
							className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-start font-body text-body-sm text-on-surface transition-colors hover:bg-surface-container-high hover:text-primary"
						>
							<Icon name="description" className="text-[16px] text-secondary" />
							<span>{t("tableExport.word")}</span>
						</button>
					</div>
				</Reveal>
			</div>

			<table className="w-full border-collapse">
				<thead>
					<tr>
						{table.header.map((cell, i) => (
							<th key={i} scope="col" dir="auto">
								{cell}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{table.rows.map((row, r) => (
						<tr key={r}>
							{row.map((cell, c) => (
								<td key={c} dir="auto">
									{cell}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
