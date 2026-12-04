import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Trans } from "react-i18next";
import i18n from "@/i18n";

/**
 * Trans basic-HTML allowlist (v1.8.3 regression guard).
 *
 * react-i18next's default `transKeepBasicHtmlNodesFor` is ['br','strong','i','p']
 * — <em> (and <code>) are NOT kept, so a translation like "Hit <em>Collect</em>"
 * rendered the literal tags (the user-visible "&lt;em&gt;Collect&lt;/em&gt;"
 * bug in the empty-brief message). The app instance now keeps em + code under
 * `i18n.options.react`. Rendering WITHOUT children forces the catalog value
 * (not the Trans default children), which is where the bug lived.
 */
describe("Trans basic HTML nodes (v1.8.3)", () => {
	it("renders <em> from the catalog value as an element", () => {
		const { container } = render(
			<Trans i18n={i18n} i18nKey="brief.emptyRangeBody" />,
		);
		const em = container.querySelector("em");
		expect(em).toBeTruthy();
		expect(em?.textContent).toBe("Collect");
		// The literal tag text must never leak into the DOM.
		expect(container.innerHTML).not.toContain("&lt;em&gt;");
	});

	it("still renders <strong> (news mode hint) as an element", () => {
		const { container } = render(
			<Trans i18n={i18n} i18nKey="brief.newsHint" />,
		);
		const strong = container.querySelector("strong");
		expect(strong).toBeTruthy();
		expect(container.innerHTML).not.toContain("&lt;strong&gt;");
	});
});
