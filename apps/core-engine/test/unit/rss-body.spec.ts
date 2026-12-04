import {
	DEFAULT_FEED_PRIORITY,
	selectFeedBody,
} from "../../src/modules/crawler/adapters/rss-adapter.js";

/**
 * RSS feed-body selection (v1.8.3) — the content:encoded fix.
 *
 * rss-parser maps RSS 2.0 <description> → entry.content and <content:encoded>
 * → entry["content:encoded"]. Reading only the former is what produced EMPTY
 * bodies for feeds that publish their full body in content:encoded with a
 * short/empty description. These tests pin the preference order, the
 * image-only-description trap, and the per-source feedPriority override.
 */
describe("RssAdapter.selectFeedBody", () => {
	it("prefers content:encoded when the feed publishes its full body there (the empty-body bug)", () => {
		const { content, rawContent } = selectFeedBody({
			title: "Story",
			// No <description> at all — the feed's full body lives in content:encoded.
			"content:encoded":
				"<p>Full <strong>article</strong> body here.</p><p>Second paragraph.</p>",
		});
		expect(content).toContain("Full article body here.");
		expect(content).toContain("Second paragraph.");
		expect(rawContent).toContain("<strong>article</strong>");
	});

	it("falls back to description when there is no content:encoded", () => {
		const { content, rawContent } = selectFeedBody({
			title: "Story",
			content: "Just a description.",
			contentSnippet: "Just a description.",
		});
		expect(content).toBe("Just a description.");
		// A plain-text description carries no markup.
		expect(rawContent).toBeNull();
	});

	it("skips a truthy-but-image-only description and uses the snippet/summary", () => {
		const { content } = selectFeedBody({
			title: "Story",
			// Image-only markup: htmlToReadableText yields "" — must not win.
			content: "<img src='https://example.com/a.png' />",
			contentSnippet: "",
			summary: "Real prose from the summary.",
		});
		expect(content).toBe("Real prose from the summary.");
	});

	it("returns an empty body when nothing usable exists", () => {
		const { content, rawContent } = selectFeedBody({ title: "Story" });
		expect(content).toBe("");
		expect(rawContent).toBeNull();
	});

	it("respects a per-source feedPriority override", () => {
		// The user said description first, content:encoded second.
		const { content, rawContent } = selectFeedBody(
			{
				title: "Story",
				"content:encoded": "<p>Long encoded body.</p>",
				content: "Description text.",
				contentSnippet: "Description text.",
			},
			["content", "content:encoded", "snippet"],
		);
		expect(content).toBe("Description text.");
		expect(rawContent).toBeNull();
	});

	it("marks rawContent only when the chosen body carries markup", () => {
		const html = selectFeedBody({
			"content:encoded": "<p>Encoded <b>HTML</b> body.</p>",
		});
		expect(html.rawContent).toContain("<b>HTML</b>");

		const text = selectFeedBody({
			content: "Plain text, no tags.",
			contentSnippet: "Plain text, no tags.",
		});
		expect(text.rawContent).toBeNull();
	});

	it("exposes the default priority (content:encoded → content → snippet)", () => {
		expect(DEFAULT_FEED_PRIORITY).toEqual([
			"content:encoded",
			"content",
			"snippet",
		]);
	});
});
