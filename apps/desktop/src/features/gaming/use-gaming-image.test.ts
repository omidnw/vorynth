import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useGamingImage } from "@/features/gaming/use-gaming-image.js";
import {
	readResponseBytes,
	type ByteProgress,
} from "@/features/gaming/read-response-bytes.js";

vi.mock("@/lib/api/local-capability", () => ({
	getLocalCapability: () => "desktop-capability",
}));

const STEAM_IMAGE = "https://clan.fastly.steamstatic.com/images/1/a.png";

function pngResponse(): Response {
	return new Response("abcdef", {
		status: 200,
		headers: { "content-length": "6", "content-type": "image/png" },
	});
}

beforeEach(() => {
	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		value: vi.fn(() => "blob:mock-image"),
	});
	Object.defineProperty(URL, "revokeObjectURL", {
		configurable: true,
		value: vi.fn(),
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("readResponseBytes", () => {
	it("reports real loaded/total bytes from Content-Length", async () => {
		const progress: ByteProgress[] = [];
		const blob = await readResponseBytes(pngResponse(), (next) =>
			progress.push(next),
		);
		expect(blob.size).toBe(6);
		expect(progress.at(-1)).toEqual({ loaded: 6, total: 6 });
	});
});

describe("useGamingImage", () => {
	it("loads through the engine proxy with byte progress", async () => {
		const fetchMock = vi.fn(async () => pngResponse());
		vi.stubGlobal("fetch", fetchMock);
		const { result } = renderHook(() => useGamingImage(STEAM_IMAGE, true));

		await waitFor(() => expect(result.current.state).toBe("ready"));
		expect(fetchMock).toHaveBeenCalledWith(
			expect.stringContaining("/gaming/images/source?url="),
			expect.objectContaining({
				headers: { "X-Vorynth-Local-Capability": "desktop-capability" },
			}),
		);
		expect(result.current.src).toBe("blob:mock-image");
		expect(result.current.loaded).toBe(6);
		expect(result.current.total).toBe(6);
	});

	it("exposes a reload after a failed load", async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response(null, { status: 503 }))
			.mockResolvedValueOnce(pngResponse());
		vi.stubGlobal("fetch", fetchMock);
		const { result } = renderHook(() => useGamingImage(STEAM_IMAGE, true));

		await waitFor(() => expect(result.current.state).toBe("error"));
		act(() => result.current.reload());
		await waitFor(() => expect(result.current.state).toBe("ready"));
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});
});
