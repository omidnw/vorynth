import { describe, expect, it } from "vitest";
import {
	DEFAULT_PRICE_REGIONS,
	PRICE_REGION_OPTIONS,
	regionName,
} from "./gaming-price-regions.js";

describe("gaming price regions", () => {
	it("uses unique two-letter codes and includes the US base", () => {
		expect(DEFAULT_PRICE_REGIONS).toContain("US");
		expect(new Set(DEFAULT_PRICE_REGIONS).size).toBe(
			DEFAULT_PRICE_REGIONS.length,
		);
		expect(
			DEFAULT_PRICE_REGIONS.every((region) => /^[A-Z]{2}$/.test(region)),
		).toBe(true);
		expect(
			PRICE_REGION_OPTIONS.every((region) => /^[A-Z]{2}$/.test(region)),
		).toBe(true);
	});

	it("localizes a region name", () => {
		expect(regionName("DE", "en")).toBe("Germany");
		expect(regionName("JP", "en")).toBe("Japan");
	});
});
