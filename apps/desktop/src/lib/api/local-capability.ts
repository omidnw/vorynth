/**
 * Trusted-desktop capability bootstrap (v1.8.4).
 *
 * The engine generates a per-process secret and writes a mode-0600 handoff
 * file. Only the Tauri shell can read it (`local_capability` IPC); the value is
 * cached in native memory and returned once to the app webview. The engine
 * never serves it over HTTP and never logs it. If the app runs outside the
 * desktop shell or the handoff is unavailable, we keep `null` and private
 * Gaming routes fail closed (403) while public Gaming keeps working.
 */
let capability: string | null = null;
let resolving: Promise<void> | null = null;

export async function initLocalCapability(): Promise<void> {
	const isTauri =
		typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
	if (!isTauri) return;
	if (!resolving) {
		resolving = (async () => {
			try {
				const { invoke } = await import("@tauri-apps/api/core");
				const value = await invoke<string>("local_capability");
				capability =
					typeof value === "string" && value.length >= 32 ? value : null;
			} catch {
				// Fail closed: no capability means no private Steam access.
				capability = null;
			}
		})();
	}
	return resolving;
}

/** The capability header value, or null when this is not the trusted shell. */
export function getLocalCapability(): string | null {
	return capability;
}
