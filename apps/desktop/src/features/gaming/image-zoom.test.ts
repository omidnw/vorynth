import { describe, expect, it } from "vitest";
import {
	clampImageView,
	isFitted,
	MAX_IMAGE_SCALE,
	MIN_IMAGE_SCALE,
	panImageView,
	zoomImageView,
} from "./image-zoom.js";

// An 800×400 image fitted inside a 1000×600 stage.
const STAGE = { width: 1000, height: 600 };
const IMAGE = { width: 800, height: 400 };

describe("image-zoom", () => {
	it("centers an image that fits and ignores a stray offset", () => {
		expect(clampImageView({ scale: 1, x: 50, y: 50 }, STAGE, IMAGE)).toEqual({
			scale: 1,
			x: 0,
			y: 0,
		});
	});

	it("clamps panning to the scaled image edges", () => {
		// 800×400 at 2× = 1600×800; the stage is 1000×600 →
		// 300 px of horizontal travel and 100 px vertically.
		expect(
			clampImageView({ scale: 2, x: 9999, y: -9999 }, STAGE, IMAGE),
		).toEqual({ scale: 2, x: 300, y: -100 });
	});

	it("zooms around the center and keeps the offset proportional", () => {
		const view = zoomImageView(
			{ scale: 2, x: 100, y: 0 },
			4,
			{ x: 0, y: 0 },
			STAGE,
			IMAGE,
		);
		expect(view.scale).toBe(4);
		expect(view.x).toBe(200);
	});

	it("keeps the anchor point fixed while zooming", () => {
		const anchor = { x: 200, y: 0 };
		const before = { scale: 2, x: 100, y: 0 };
		const after = zoomImageView(before, 3, anchor, STAGE, IMAGE);
		// The image point under the anchor stays under it:
		// (anchor - x) / scale is the same before and after.
		expect((anchor.x - after.x) / after.scale).toBeCloseTo(
			(anchor.x - before.x) / before.scale,
		);
	});

	it("clamps the scale to the allowed range", () => {
		expect(
			zoomImageView({ scale: 1, x: 0, y: 0 }, 999, { x: 0, y: 0 }, STAGE, IMAGE)
				.scale,
		).toBe(MAX_IMAGE_SCALE);
		expect(
			zoomImageView({ scale: 2, x: 0, y: 0 }, 0.1, { x: 0, y: 0 }, STAGE, IMAGE)
				.scale,
		).toBe(MIN_IMAGE_SCALE);
	});

	it("pans by a screen-pixel delta", () => {
		expect(
			panImageView({ scale: 2, x: 0, y: 0 }, 100, -50, STAGE, IMAGE),
		).toEqual({ scale: 2, x: 100, y: -50 });
	});

	it("reports whether the view is fitted", () => {
		expect(isFitted({ scale: 1, x: 0, y: 0 })).toBe(true);
		expect(isFitted({ scale: 2, x: 0, y: 0 })).toBe(false);
	});
});
