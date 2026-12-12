import { afterEach, describe, expect, it, vi } from "vitest";
import {
	exitBrowserFullscreen,
	requestBrowserFullscreen,
} from "@/features/gaming/video-fullscreen.js";

/**
 * Element fullscreen (v1.8.6) — the player element goes fullscreen, never the
 * application window. WebKit exposes the API through the desktop shell's
 * `macos-private-api` feature; these tests pin the request/exit contract and
 * the prefixed fallback.
 */

afterEach(() => {
	vi.restoreAllMocks();
});

describe("video element fullscreen", () => {
	it("reports a refused request when the runtime has no API", async () => {
		const element = document.createElement("div");
		expect(await requestBrowserFullscreen(element)).toBe(false);
	});

	it("uses the standard element API when available", async () => {
		const element = document.createElement("div");
		const request = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(element, "requestFullscreen", {
			configurable: true,
			value: request,
		});

		expect(await requestBrowserFullscreen(element)).toBe(true);
		expect(request).toHaveBeenCalledTimes(1);
	});

	it("falls back to WebKit's prefixed API", async () => {
		const element = document.createElement("div");
		const prefixed = vi.fn();
		Object.defineProperty(element, "requestFullscreen", {
			configurable: true,
			value: vi.fn().mockRejectedValue(new Error("denied")),
		});
		Object.defineProperty(element, "webkitRequestFullscreen", {
			configurable: true,
			value: prefixed,
		});

		expect(await requestBrowserFullscreen(element)).toBe(true);
		expect(prefixed).toHaveBeenCalledTimes(1);
	});

	it("exits through the standard or prefixed API", async () => {
		const exit = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(document, "exitFullscreen", {
			configurable: true,
			value: exit,
		});

		await exitBrowserFullscreen();
		expect(exit).toHaveBeenCalledTimes(1);
	});
});
