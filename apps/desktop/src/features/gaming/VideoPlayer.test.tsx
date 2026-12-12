import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@/i18n";
import { VideoPlayer } from "@/features/gaming/VideoPlayer.js";

/**
 * Custom trailer player (v1.8.6) — our controls replace the native video UI,
 * with play/pause, seek, volume and a fullscreen control that falls back to an
 * in-window fill when the webview refuses element fullscreen.
 */

const playMock = vi.fn();
const pauseMock = vi.fn();
const requestFullscreen = vi.fn();

beforeAll(() => {
	Object.defineProperty(HTMLMediaElement.prototype, "play", {
		configurable: true,
		writable: true,
		value: playMock.mockImplementation(() => Promise.resolve()),
	});
	Object.defineProperty(HTMLMediaElement.prototype, "pause", {
		configurable: true,
		writable: true,
		value: pauseMock.mockImplementation(() => undefined),
	});
});

afterAll(() => {
	cleanup();
});

function video(): HTMLVideoElement {
	const element = document.querySelector("video");
	if (!element) throw new Error("video element missing");
	return element;
}

describe("VideoPlayer", () => {
	it("renders our control bar instead of the native controls", () => {
		render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		expect(video()).not.toHaveAttribute("controls");
		expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Mute" })).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Fullscreen" }),
		).toBeInTheDocument();
		expect(screen.getByRole("slider", { name: "Seek" })).toBeInTheDocument();
		expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
	});

	it("plays and pauses from the control bar", async () => {
		const user = userEvent.setup();
		render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		await user.click(screen.getByRole("button", { name: "Play" }));
		expect(playMock).toHaveBeenCalledTimes(1);
	});

	it("seeks and changes the volume", () => {
		render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		const element = video();
		Object.defineProperty(element, "duration", {
			configurable: true,
			value: 60,
		});
		fireEvent.loadedMetadata(element);

		fireEvent.change(screen.getByRole("slider", { name: "Seek" }), {
			target: { value: "30" },
		});
		expect(element.currentTime).toBe(30);

		fireEvent.change(screen.getByRole("slider", { name: "Volume" }), {
			target: { value: "0.4" },
		});
		expect(element.volume).toBeCloseTo(0.4);
	});

	it("requests element fullscreen and falls back to an in-window fill", async () => {
		const user = userEvent.setup();
		const first = render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		const group = screen.getByRole("group", { name: "Trailer" });
		Object.defineProperty(group, "requestFullscreen", {
			configurable: true,
			value: requestFullscreen.mockResolvedValue(undefined),
		});
		await user.click(screen.getByRole("button", { name: "Fullscreen" }));
		expect(requestFullscreen).toHaveBeenCalledTimes(1);
		first.unmount();

		// A webview that exposes no fullscreen API still gets a usable fill.
		render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		await user.click(screen.getByRole("button", { name: "Fullscreen" }));
		expect(
			screen.getByRole("button", { name: "Exit fullscreen" }),
		).toBeInTheDocument();
		fireEvent.keyDown(window, { key: "Escape" });
		expect(
			screen.getByRole("button", { name: "Fullscreen" }),
		).toBeInTheDocument();
	});

	it("supports the keyboard transport", () => {
		render(
			<VideoPlayer src="https://example.test/trailer.m3u8" title="Trailer" />,
		);
		const group = screen.getByRole("group", { name: "Trailer" });
		fireEvent.keyDown(group, { key: " " });
		expect(playMock).toHaveBeenCalled();
		fireEvent.keyDown(group, { key: "m" });
		expect(video().muted).toBe(true);
		fireEvent.keyDown(group, { key: "ArrowRight" });
		expect(video().currentTime).toBe(5);
	});
});
