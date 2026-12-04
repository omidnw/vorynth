/**
 * Shared table toolkit (@vorynth/tables) — the reader's table support.
 *
 * Stored story bodies carry HTML tables as markdown pipe-blocks (the engine's
 * `tableToMarkdown` in html-extract.ts produces `| a | b |` rows). This package
 * parses those blocks back into structured rows (for rendering real `<table>`
 * elements) and writes them out as real Excel (.xlsx) and Word (.docx) files.
 *
 * The writers emit MINIMAL but valid OOXML — a single workbook with one sheet
 * per table, a Word document with a bordered table per story table — zipped
 * with `fflate` (already a repo dependency). Stored content is never touched:
 * parsing and export are presentation-only (R-A05).
 */

import { strToU8, zipSync } from "fflate";

/** A parsed markdown pipe-table: header row + data rows. */
export interface MarkdownTable {
	header: string[];
	rows: string[][];
}

/** A body split into contiguous text and table parts. */
export type TableSegment =
	{ kind: "text"; text: string } | { kind: "table"; table: MarkdownTable };

/** A line that opens and closes with a pipe — a candidate table row. */
const TABLE_LINE_RE = /^\s*\|.*\|\s*$/;
/** The `| --- | --- |` separator row that distinguishes a table from prose. */
const SEPARATOR_RE = /^\s*\|[\s:|-]+\|\s*$/;

/**
 * Split a markdown pipe-table line into cells. A literal pipe inside a cell is
 * escaped by the engine as `\|` — unescape it and keep any other backslash
 * verbatim.
 */
function splitCells(line: string): string[] {
	// Strip the wrapping pipes first so the split is uniform.
	const inner = line.trim().replace(/^\|/, "").replace(/\|$/, "");
	const cells: string[] = [];
	let current = "";
	for (let i = 0; i < inner.length; i++) {
		const ch = inner[i]!;
		if (ch === "\\" && inner[i + 1] === "|") {
			current += "|";
			i++; // consume the escaped pipe
			continue;
		}
		if (ch === "|") {
			cells.push(current);
			current = "";
			continue;
		}
		current += ch;
	}
	cells.push(current);
	return cells.map((c) => c.trim());
}

/** Pad every row (and the header) to the widest row — ragged source rows get
 *  trailing empty cells so the exported grid stays rectangular. */
function normalizeTable(table: MarkdownTable): MarkdownTable {
	const width = Math.max(
		table.header.length,
		...table.rows.map((r) => r.length),
	);
	const pad = (row: string[]): string[] => [
		...row,
		...Array(Math.max(0, width - row.length)).fill(""),
	];
	return { header: pad(table.header), rows: table.rows.map(pad) };
}

/**
 * Split a story body into text and table segments. A table block is a pipe
 * line whose NEXT line is a `| --- |` separator — prose that merely contains
 * `|` (no separator) stays plain text. Text keeps its exact newlines so the
 * rendered side never changes for bodies without tables.
 */
export function splitTableSegments(text: string): TableSegment[] {
	const segments: TableSegment[] = [];
	const lines = text.split("\n");
	let textBuf: string[] = [];

	const flushText = () => {
		if (textBuf.length > 0) {
			segments.push({ kind: "text", text: textBuf.join("\n") });
			textBuf = [];
		}
	};

	let i = 0;
	while (i < lines.length) {
		const line = lines[i]!;
		const next = lines[i + 1];
		if (
			TABLE_LINE_RE.test(line) &&
			next !== undefined &&
			SEPARATOR_RE.test(next)
		) {
			flushText();
			const header = splitCells(line);
			i += 2; // skip header + separator
			const rows: string[][] = [];
			while (i < lines.length && TABLE_LINE_RE.test(lines[i]!)) {
				rows.push(splitCells(lines[i]!));
				i++;
			}
			segments.push({
				kind: "table",
				table: normalizeTable({ header, rows }),
			});
		} else {
			textBuf.push(line);
			i++;
		}
	}
	flushText();
	return segments;
}

/** All tables in a body, in order (the reader's "does this body have a
 *  table?" check and the export dialogs' input). */
export function parseMarkdownTables(text: string): MarkdownTable[] {
	return splitTableSegments(text)
		.filter(
			(s): s is { kind: "table"; table: MarkdownTable } => s.kind === "table",
		)
		.map((s) => s.table);
}

// ── OOXML shared bits ────────────────────────────────────────────────────────

function xmlEscape(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

const XML_DECL = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;

const CONTENT_TYPES_RELS =
	"application/vnd.openxmlformats-package.relationships+xml";
const CONTENT_TYPES_XML = "application/xml";

/** Spreadsheet column letters: 0 → A, 25 → Z, 26 → AA, … */
function colName(index: number): string {
	let name = "";
	let n = index;
	while (n >= 0) {
		name = String.fromCharCode(65 + (n % 26)) + name;
		n = Math.floor(n / 26) - 1;
	}
	return name;
}

// ── Excel (.xlsx) — minimal workbook, inline strings, one sheet per table ────

function buildWorksheetXml(table: MarkdownTable): string {
	const rows = [table.header, ...table.rows];
	const rowXml = rows
		.map((row, r) => {
			const cells = row
				.map(
					(cell, c) =>
						`<c r="${colName(c)}${r + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(cell)}</t></is></c>`,
				)
				.join("");
			return `<row r="${r + 1}">${cells}</row>`;
		})
		.join("");
	return `${XML_DECL}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
}

function buildWorkbookXml(sheetCount: number): string {
	const sheets = Array.from(
		{ length: sheetCount },
		(_, i) =>
			`<sheet name="Table ${i + 1}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
	).join("");
	return `${XML_DECL}
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${sheets}</sheets>
</workbook>`;
}

function buildContentTypesXml(partNames: string[]): string {
	const overrides = partNames
		.map(
			(name) =>
				`<Override PartName="${name}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${name.includes("worksheets") ? "worksheet" : "sheet.main"}+xml"/>`,
		)
		.join("");
	return `${XML_DECL}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="${CONTENT_TYPES_RELS}"/>
  <Default Extension="xml" ContentType="${CONTENT_TYPES_XML}"/>
  ${overrides}
</Types>`;
}

/** Build a real .xlsx workbook — one worksheet per table, inline strings (no
 *  shared-strings part), no styles. Opens cleanly in Excel/Sheets. */
export function tablesToXlsx(tables: MarkdownTable[]): Uint8Array {
	const sheetNames = tables.map((_, i) => `xl/worksheets/sheet${i + 1}.xml`);
	const workbookRels = tables
		.map(
			(_, i) =>
				`<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
		)
		.join("");

	const files: Record<string, Uint8Array> = {
		"[Content_Types].xml": strToU8(buildContentTypesXml(sheetNames)),
		"_rels/.rels": strToU8(`${XML_DECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
		"xl/workbook.xml": strToU8(buildWorkbookXml(tables.length)),
		"xl/_rels/workbook.xml.rels": strToU8(`${XML_DECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels}
</Relationships>`),
	};
	tables.forEach((table, i) => {
		files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(
			buildWorksheetXml(table),
		);
	});
	return zipSync(files, { level: 6 });
}

/** A single table as a .xlsx workbook (one sheet). */
export function tableToXlsx(table: MarkdownTable): Uint8Array {
	return tablesToXlsx([table]);
}

// ── Word (.docx) — minimal document, bordered table(s) ───────────────────────

function buildDocxDocumentXml(tables: MarkdownTable[], title?: string): string {
	const titleXml = title?.trim()
		? `<w:p><w:r><w:rPr><w:b/><w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${xmlEscape(title.trim())}</w:t></w:r></w:p>`
		: "";
	const tableXml = tables
		.map((table) => {
			const rows = [table.header, ...table.rows];
			const rowXml = rows
				.map((row, r) => {
					const cells = row
						.map(
							(cell) =>
								`<w:tc><w:p><w:r><w:rPr>${r === 0 ? "<w:b/>" : ""}</w:rPr><w:t xml:space="preserve">${xmlEscape(cell)}</w:t></w:r></w:p></w:tc>`,
						)
						.join("");
					return `<w:tr>${cells}</w:tr>`;
				})
				.join("");
			return `<w:tbl>
  <w:tblPr>
    <w:tblBorders>
      <w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>
      <w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>
      <w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>
      <w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>
      <w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>
      <w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>
    </w:tblBorders>
  </w:tblPr>
  ${rowXml}
</w:tbl>`;
		})
		.join("\n\n");
	return `${XML_DECL}
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
${titleXml}
${tableXml}
    <w:sectPr/>
  </w:body>
</w:document>`;
}

/** Build a real .docx document — the tables as bordered Word tables, with an
 *  optional bold title paragraph above them. Opens cleanly in Word. */
export function tablesToDocx(
	tables: MarkdownTable[],
	title?: string,
): Uint8Array {
	const files: Record<string, Uint8Array> = {
		"[Content_Types].xml": strToU8(`${XML_DECL}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="${CONTENT_TYPES_RELS}"/>
  <Default Extension="xml" ContentType="${CONTENT_TYPES_XML}"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`),
		"_rels/.rels": strToU8(`${XML_DECL}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`),
		"word/document.xml": strToU8(buildDocxDocumentXml(tables, title)),
	};
	return zipSync(files, { level: 6 });
}

/** A single table as a .docx document. */
export function tableToDocx(table: MarkdownTable, title?: string): Uint8Array {
	return tablesToDocx([table], title);
}
