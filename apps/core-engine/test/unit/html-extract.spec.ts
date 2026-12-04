import {
	extractArticle,
	htmlToReadableText,
} from "../../src/modules/crawler/adapters/html-extract.js";

/**
 * Shared HTML extraction (v1.8.0) — the content-quality fix: inline `<script>`
 * JSON and `<audio>/<video>` fallback chrome must not leak into the extracted
 * body (the Google AI Blog junk from the user's report).
 */
const PAGE = `<!doctype html><html><head><title>July updates</title></head><body>
  <article>
    <h1>July AI updates</h1>
    <script type="application/ld+json">{"play_video": "Play video", "pause_video": "Pause video"}</script>
    <p>Google released a bunch of new AI updates in July.</p>
    <audio controls>
      Your browser does not support the audio element.
      <source src="x.mp3" />
    </audio>
    <p>{ "reading_time": "[[read-time]] min read" }</p>
    <p>They launched faster Gemini models and better music tools.</p>
  </article>
</body></html>`;

describe("extractArticle — content quality", () => {
	it("keeps the prose and drops inline JSON + audio chrome", () => {
		const page = extractArticle(PAGE, "https://example.com/x", {});
		expect(page.content).toContain("Google released a bunch of new AI updates");
		expect(page.content).toContain("faster Gemini models");
		expect(page.content).not.toContain("play_video");
		expect(page.content).not.toContain("browser does not support");
		expect(page.content).not.toContain("reading_time");
		expect(page.content).not.toContain("[[");
		expect(page.content).not.toContain("{");
	});

	it("still extracts a body when a content selector is given", () => {
		const page = extractArticle(PAGE, "https://example.com/x", {
			contentSelector: "article",
		});
		expect(page.title).toBe("July AI updates");
		expect(page.content).toContain("Google released a bunch of new AI updates");
		expect(page.content).not.toContain("play_video");
	});

	it("drops a leading duplicate of the page title from the body (v1.8.3)", () => {
		const page = extractArticle(
			`<!doctype html><html><body><article>
				<h1>July AI updates</h1>
				<p>Google released a bunch of new AI updates in July.</p>
			</article></body></html>`,
			"https://example.com/x",
			{},
		);
		expect(page.title).toBe("July AI updates");
		expect(page.content).not.toContain("July AI updates");
		expect(page.content).toContain("Google released a bunch of new AI updates");
	});

	it("removes breadcrumb/site <nav> and a leading byline from the body (v1.8.3)", () => {
		const page = extractArticle(
			`<!doctype html><html><body><article>
				<nav aria-label="Breadcrumb">
					<span>Breadcrumb</span><a href="/">Home</a><a href="/ai">Innovation &amp; AI</a>
				</nav>
				<h1>AMIE study</h1>
				<p>Anil Palepu</p>
				<p>Research Lead</p>
				<p>Aug 11, 2026</p>
				<p>When you visit a doctor, a consultation extends far beyond words.</p>
			</article></body></html>`,
			"https://example.com/x",
			{},
		);
		expect(page.content).not.toContain("Breadcrumb");
		expect(page.content).not.toContain("Home");
		expect(page.content).not.toContain("Anil Palepu");
		expect(page.content).not.toContain("Research Lead");
		expect(page.content).not.toContain("Aug 11, 2026");
		expect(page.content).toContain(
			"When you visit a doctor, a consultation extends far beyond words.",
		);
	});

	it("preserves paragraph breaks at block boundaries (readability)", () => {
		const page = extractArticle(
			`<!doctype html><html><body><article>
				<p>First paragraph about agents.</p>
				<h2>Set the ground rules</h2>
				<p>We started by defining principles.</p>
				<ul><li>One</li><li>Two</li></ul>
			</article></body></html>`,
			"https://example.com/x",
			{},
		);
		// Each block element is separated by a blank line in the flattened text,
		// so the body keeps its reading structure instead of one wall of words.
		expect(page.content).toContain(
			"First paragraph about agents.\n\nSet the ground rules",
		);
		expect(page.content).toContain("ground rules\n\nWe started");
		expect(page.content).toContain("One\n\nTwo");
	});
});

describe("htmlToReadableText — tables + feed content (v1.8.0)", () => {
	it("turns a table into a markdown pipe block instead of flattened cells", () => {
		const html = `<article>
			<p>Five layers of defense.</p>
			<table>
				<thead><tr><th>Risk</th><th>Control layer</th><th>What happens</th></tr></thead>
				<tbody>
					<tr><td>Hallucination</td><td>Provenance</td><td>The agent invents plausible-but-wrong output.</td></tr>
					<tr><td>Ungated output</td><td>Policy</td><td>No independent gate stops broken changes.</td></tr>
				</tbody>
			</table>
			<p>End of post.</p>
		</article>`;
		const text = htmlToReadableText(html);
		// Cells keep their row/column structure (pipe block), not disjoint lines.
		expect(text).toContain("| Risk | Control layer | What happens |");
		expect(text).toContain(
			"| Hallucination | Provenance | The agent invents plausible-but-wrong output. |",
		);
		expect(text).toContain(
			"| Ungated output | Policy | No independent gate stops broken changes. |",
		);
		// Prose around the table still reads as paragraphs.
		expect(text).toContain("Five layers of defense.\n\n| Risk");
		expect(text).toContain("|\n\nEnd of post.");
		// A pipe inside a cell is escaped so the block stays aligned.
		const escaped = htmlToReadableText(
			"<table><tr><td>a | b</td><td>c</td></tr></table>",
		);
		expect(escaped).toContain("| a \\| b | c |");
	});

	it("drops empty tables and script/style chrome like extractArticle", () => {
		const text = htmlToReadableText(
			`<body><script>{"junk":true}</script><table></table><p>Real prose.</p></body>`,
		);
		expect(text).toContain("Real prose.");
		expect(text).not.toContain("junk");
		expect(text).not.toContain("|");
	});

	it("collapses non-breaking spaces from feed HTML", () => {
		const text = htmlToReadableText(
			"<p>HCP\u00a0Terraform\u00a0is\u00a0the\u00a0control\u00a0plane.</p>",
		);
		expect(text).toBe("HCP Terraform is the control plane.");
	});
});

describe("htmlToReadableText — inline-tag spacing + invisible chars (v1.8.3)", () => {
	it("keeps words apart when inline markup is stripped (code/strong/a)", () => {
		// Netflix TechBlog (Medium): `<code>started_watching</code>edges` used to
		// flatten to "started_watchingedges" — cheerio's .text() concatenates.
		const text = htmlToReadableText(
			"<p>fetch <code>started_watching</code>edges and apply <strong>temporal</strong>filters.</p>",
		);
		expect(text).toContain("fetch started_watching edges");
		expect(text).toContain("temporal filters.");
	});

	it("does not add a space before punctuation or an existing space", () => {
		const text = htmlToReadableText(
			"<p>Use <code>has_profile</code>. Then <code>has_profile</code> is enough.</p>",
		);
		expect(text).toContain("Use has_profile.");
		expect(text).toContain("has_profile is enough.");
		expect(text).not.toContain("has_profile .");
		expect(text).not.toContain("has_profile  ");
	});

	it("strips zero-width / invisible characters (Medium artifacts)", () => {
		const text = htmlToReadableText(
			"<p>\u200b\u200bStep 5: Smart Filtering</p><p>Part 3\u200a—\u200aQuerying</p>",
		);
		expect(text).toContain("Step 5: Smart Filtering");
		expect(text).toContain("Part 3 — Querying");
		expect(text).not.toContain("\u200b");
		expect(text).not.toContain("\u200a");
	});

	it("collapses narrow spaces (thin/hair) like regular spaces", () => {
		const text = htmlToReadableText("<p>a\u2009b\u200ac</p>");
		expect(text).toBe("a b c");
	});

	it("splits a snake_case token glued to the following word (Medium artifact)", () => {
		// Medium's feed serialization drops the space after an inline <code>
		// token — the HTML literally reads "started_watchingedges".
		const text = htmlToReadableText(
			"<p>a large number of started_watchingedges. Fetch has_profileedges next.</p>",
		);
		expect(text).toContain("started_watching edges.");
		expect(text).toContain("has_profile edges next.");
		expect(text).not.toContain("started_watchingedges");
	});

	it("leaves ordinary text and standalone identifiers untouched", () => {
		const text = htmlToReadableText(
			"<p>snake_case is a convention. Use max_edge_cnt for limits.</p>",
		);
		expect(text).toContain("snake_case is a convention.");
		expect(text).toContain("max_edge_cnt for limits.");
	});

	it("strips a leading title from feed content when the title is passed", () => {
		const text = htmlToReadableText(
			"<h3>AMIE study</h3><p>When you visit a doctor, a consultation extends far beyond words.</p>",
			"AMIE study",
		);
		expect(text).toContain(
			"When you visit a doctor, a consultation extends far beyond words.",
		);
		expect(text).not.toContain("AMIE study");
	});
});
