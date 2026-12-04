import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import {
	parseMarkdownTables,
	splitTableSegments,
	tableToDocx,
	tableToXlsx,
	tablesToXlsx,
	type MarkdownTable,
} from "@vorynth/tables";

/**
 * @vorynth/tables (v1.8.4) — markdown pipe-block parsing (the engine stores
 * HTML tables as `| a | b |` text in `content`) and real Excel/Word export.
 * The writers must produce VALID zips whose OOXML carries every cell — so we
 * unzip with fflate and assert on the XML, not just on bytes.
 */

const MICROSOFT_SCHEDULE = `Schedule

| Date | Topic | Focus | Registration Link |
| --- | --- | --- | --- |
| August 18 | Extending agents with skills and actions | Learn how declarative agents can be extended with skills and actions. | https://aka.ms/m365agentsplaybook/ep2 |
| August 25 | Grounding agents with WorkIQ | Explore how agents can use organizational context to provide more relevant, grounded responses. | https://aka.ms/m365agentsplaybook/ep2 |

Get Ready for the Series`;

describe("splitTableSegments / parseMarkdownTables", () => {
	it("extracts a pipe-block table with its header and rows", () => {
		const tables = parseMarkdownTables(MICROSOFT_SCHEDULE);
		expect(tables).toHaveLength(1);
		const [t] = tables;
		expect(t!.header).toEqual(["Date", "Topic", "Focus", "Registration Link"]);
		expect(t!.rows).toHaveLength(2);
		expect(t!.rows[0]![0]).toBe("August 18");
		expect(t!.rows[0]![1]).toBe("Extending agents with skills and actions");
	});

	it("keeps surrounding prose as text segments around the table", () => {
		const segments = splitTableSegments(MICROSOFT_SCHEDULE);
		expect(segments.map((s) => s.kind)).toEqual(["text", "table", "text"]);
		const [before, , after] = segments;
		expect(before?.kind === "text" ? before.text : "").toContain("Schedule");
		expect(after?.kind === "text" ? after.text : "").toContain(
			"Get Ready for the Series",
		);
	});

	it("does not treat prose that merely contains pipes as a table", () => {
		const prose = "Use `a | b` for separators.\nNot a table here.";
		expect(parseMarkdownTables(prose)).toHaveLength(0);
		expect(splitTableSegments(prose).map((s) => s.kind)).toEqual(["text"]);
	});

	it("unescapes `\\|` inside cells back to a literal pipe", () => {
		const body = "| Col A | Col B |\n| --- | --- |\n| a \\| b | c |";
		const [t] = parseMarkdownTables(body);
		expect(t!.rows[0]![0]).toBe("a | b");
	});

	it("pads ragged rows to the widest row", () => {
		const body = "| A | B |\n| --- | --- |\n| 1 | 2 | 3 |";
		const [t] = parseMarkdownTables(body);
		expect(t!.header).toHaveLength(3);
		expect(t!.rows[0]).toEqual(["1", "2", "3"]);
	});

	it("parses multiple tables in one body", () => {
		const body = "| H |\n| --- |\n| a |\n\n| X | Y |\n| --- | --- |\n| 1 | 2 |";
		expect(parseMarkdownTables(body)).toHaveLength(2);
	});
});

describe("tableToXlsx — real workbook", () => {
	const table: MarkdownTable = {
		header: ["Date", "Topic"],
		rows: [
			["August 18", "Extending agents"],
			["August 25", "Grounding agents"],
		],
	};

	it("produces a zip with the expected OOXML parts", () => {
		const files = unzipSync(tableToXlsx(table));
		expect(Object.keys(files).sort()).toEqual([
			"[Content_Types].xml",
			"_rels/.rels",
			"xl/_rels/workbook.xml.rels",
			"xl/workbook.xml",
			"xl/worksheets/sheet1.xml",
		]);
	});

	it("writes every cell as an inline string", () => {
		const files = unzipSync(tableToXlsx(table));
		const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]!);
		for (const value of [
			"Date",
			"Topic",
			"August 18",
			"Extending agents",
			"August 25",
			"Grounding agents",
		]) {
			expect(sheet).toContain(`<t xml:space="preserve">${value}</t>`);
		}
	});

	it("escapes XML-sensitive cell content", () => {
		const files = unzipSync(
			tableToXlsx({ header: ["A"], rows: [["x < y & z"]] }),
		);
		const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]!);
		expect(sheet).toContain("x &lt; y &amp; z");
	});

	it("puts each table on its own sheet", () => {
		const files = unzipSync(
			tablesToXlsx([table, { header: ["Only"], rows: [["cell"]] }]),
		);
		expect(files["xl/worksheets/sheet2.xml"]).toBeDefined();
		expect(strFromU8(files["xl/worksheets/sheet2.xml"]!)).toContain(
			'<t xml:space="preserve">Only</t>',
		);
	});
});

describe("tableToDocx — real Word document", () => {
	const table: MarkdownTable = {
		header: ["Date", "Topic"],
		rows: [["August 18", "Extending agents"]],
	};

	it("produces a zip with the expected OOXML parts", () => {
		const files = unzipSync(tableToDocx(table));
		expect(Object.keys(files).sort()).toEqual([
			"[Content_Types].xml",
			"_rels/.rels",
			"word/document.xml",
		]);
	});

	it("writes the table cells as WordprocessingML text runs", () => {
		const files = unzipSync(tableToDocx(table, "The Playbook"));
		const doc = strFromU8(files["word/document.xml"]!);
		expect(doc).toContain("<w:tbl>");
		expect(doc).toContain("<w:b/>"); // bold header row
		expect(doc).toContain('<w:t xml:space="preserve">Date</w:t>');
		expect(doc).toContain('<w:t xml:space="preserve">Extending agents</w:t>');
		expect(doc).toContain('<w:t xml:space="preserve">The Playbook</w:t>');
	});

	it("escapes XML-sensitive cell content", () => {
		const files = unzipSync(
			tableToDocx({ header: ["A"], rows: [["a & b <c>"]] }),
		);
		const doc = strFromU8(files["word/document.xml"]!);
		expect(doc).toContain("a &amp; b &lt;c&gt;");
	});
});
