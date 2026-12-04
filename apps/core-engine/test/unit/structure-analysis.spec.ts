import { analyzeStructure } from "../../src/modules/sources/structure-analysis.js";

/**
 * Source structure analysis (v1.8.3) — what a test fetch tells us about a
 * feed's shape, and the Story Renderer / extraction-mode suggestion it drives.
 * Pure function, so these are plain unit tests.
 */
describe("analyzeStructure", () => {
	const item = (overrides: Partial<Record<string, unknown>> = {}) => ({
		title: "A Story",
		content: "",
		author: undefined,
		publishedAt: undefined,
		raw: {},
		...overrides,
	});

	it("suggests the GitHub Release renderer + feed extraction for github sources", () => {
		const a = analyzeStructure(
			[item({ content: "Release notes text." })],
			"github",
		);
		expect(a.suggestedRenderer).toBe("github-release");
		expect(a.suggestedExtraction).toBe("feed");
		expect(a.feedType).toBe("github-atom");
	});

	it("suggests the arXiv renderer + feed extraction for arxiv sources", () => {
		const a = analyzeStructure([item({ content: "Abstract text." })], "arxiv");
		expect(a.suggestedRenderer).toBe("arxiv");
		expect(a.suggestedExtraction).toBe("feed");
		expect(a.feedType).toBe("arxiv-atom");
	});

	it("suggests feed extraction for RSS when the feed publishes a full content:encoded body", () => {
		const longBody = "x".repeat(900);
		const a = analyzeStructure(
			[item({ content: longBody, raw: { "content:encoded": longBody } })],
			"rss",
		);
		expect(a.suggestedRenderer).toBe("generic");
		expect(a.suggestedExtraction).toBe("feed");
		expect(a.fieldsFound.contentEncoded).toBe(true);
	});

	it("suggests auto extraction when the RSS body is short or absent", () => {
		const a = analyzeStructure([item({ content: "Short snippet." })], "rss");
		expect(a.suggestedRenderer).toBe("generic");
		expect(a.suggestedExtraction).toBe("auto");
		expect(a.fieldsFound.contentEncoded).toBe(false);
	});

	it("detects the fields the sampled items actually carry", () => {
		const a = analyzeStructure(
			[
				item({
					title: "A Story",
					content: "Body text.",
					author: "Jane",
					publishedAt: new Date("2026-08-01"),
					raw: {
						"content:encoded": "<p>Encoded</p>",
						categories: ["security"],
						enclosure: {
							url: "https://example.com/img.png",
							type: "image/png",
						},
					},
				}),
			],
			"rss",
		);
		expect(a.fieldsFound).toEqual({
			title: true,
			description: true,
			contentEncoded: true,
			images: true,
			author: true,
			publishedAt: true,
			categories: true,
		});
	});

	it("reports the median body length of the sample", () => {
		const a = analyzeStructure(
			[
				item({ content: "12345" }),
				item({ content: "1234567" }),
				item({ content: "123" }),
			],
			"rss",
		);
		expect(a.contentSampleLength).toBe(5);
	});

	it("returns zeros and no fields for an empty sample", () => {
		const a = analyzeStructure([], "rss");
		expect(a.contentSampleLength).toBe(0);
		expect(a.fieldsFound.title).toBe(false);
		expect(a.feedType).toBe("rss-2.0");
	});
});
