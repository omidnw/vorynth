import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadBackup } from "@/features/backup/backup-api.js";

/**
 * The raw backup blob download must carry the trusted-desktop capability, not
 * only regular apiFetch calls. Synthetic Response only — no real backup.
 */

const mocks = vi.hoisted(() => ({
	initCoreBaseUrl: vi.fn(),
	getLocalCapability: vi.fn(),
}));

vi.mock("@/lib/api/config", () => ({
	apiFetch: vi.fn(),
	initCoreBaseUrl: mocks.initCoreBaseUrl,
}));
vi.mock("@/lib/api/local-capability", () => ({
	getLocalCapability: mocks.getLocalCapability,
}));

const TOKEN = "desktop-backup-capability-0123456789abcdef";

beforeEach(() => {
	vi.clearAllMocks();
	mocks.initCoreBaseUrl.mockResolvedValue("http://127.0.0.1:34117");
	mocks.getLocalCapability.mockReturnValue(TOKEN);
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response(new Blob(["snapshot"]), { status: 200 })),
	);
	vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
	vi.stubGlobal("URL", {
		...URL,
		createObjectURL: vi.fn(() => "blob:x"),
		revokeObjectURL: vi.fn(),
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("downloadBackup", () => {
	it("sends the desktop capability and disables caching", async () => {
		await downloadBackup("vorynth-2026-01-01.vorynth-backup");
		const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
		expect(fetchMock).toHaveBeenCalledWith(
			"http://127.0.0.1:34117/backup/vorynth-2026-01-01.vorynth-backup/file",
			expect.objectContaining({
				cache: "no-store",
				headers: { "X-Vorynth-Local-Capability": TOKEN },
			}),
		);
	});

	it("omits the header (and fails closed server-side) without a capability", async () => {
		mocks.getLocalCapability.mockReturnValue(null);
		await downloadBackup("vorynth-2026-01-01.vorynth-backup");
		const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>;
		expect(fetchMock).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ headers: {} }),
		);
	});
});
