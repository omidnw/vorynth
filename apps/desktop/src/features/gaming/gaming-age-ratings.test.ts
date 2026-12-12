import { describe, expect, it } from "vitest";
import { formatAgeRating } from "@/features/gaming/gaming-age-ratings.js";

/**
 * Age rating presentation (v1.8.6) — Steam's raw board keys read as clear,
 * localized labels instead of codes like `STEAM_GERMANY 16`.
 */

describe("formatAgeRating", () => {
	it("names the board, its country and the age", () => {
		expect(formatAgeRating({ board: "usk", rating: "12" }, "en")).toBe(
			"USK · Germany · 12+",
		);
		expect(formatAgeRating({ board: "dejus", rating: "14" }, "en")).toBe(
			"DEJUS · Brazil · 14+",
		);
	});

	it("localizes the country name", () => {
		expect(formatAgeRating({ board: "usk", rating: "12" }, "de")).toBe(
			"USK · Deutschland · 12+",
		);
	});

	it("keeps a self-describing board without a redundant country", () => {
		expect(
			formatAgeRating({ board: "steam_germany", rating: "16" }, "en"),
		).toBe("Steam Germany · 16+");
	});

	it("does not double the plus on textual ratings", () => {
		expect(formatAgeRating({ board: "esrb", rating: "Mature 17+" }, "en")).toBe(
			"ESRB · United States · Mature 17+",
		);
	});

	it("still renders a board Steam adds later", () => {
		expect(formatAgeRating({ board: "new_board", rating: "3" }, "en")).toBe(
			"New Board · 3+",
		);
	});
});
