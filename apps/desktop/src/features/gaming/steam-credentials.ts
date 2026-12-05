import { isTauriShell } from "@/features/plugins/plugins-folder.js";

/**
 * Optional local Steam Web API key memory (v1.8.4).
 *
 * Valve requires a personal key for GetOwnedGames, and typing it on every load
 * is the main friction for non-technical users. With explicit consent the user
 * can remember it on this device. It is kept in the desktop webview's local
 * storage only — never in the engine's database or `/settings` API, never
 * logged, and sent only to Valve's GetOwnedGames for that request.
 *
 * Outside the packaged desktop shell nothing is read or written, so a browser
 * or LAN session can never pick up the key.
 */
const STEAM_API_KEY_STORAGE = "vorynth.gaming.steamApiKey";

export function loadSavedSteamApiKey(): string {
	if (!isTauriShell()) return "";
	try {
		return localStorage.getItem(STEAM_API_KEY_STORAGE)?.trim() ?? "";
	} catch {
		return "";
	}
}

/** Returns false when storage is unavailable; the request still proceeds. */
export function saveSteamApiKey(key: string): boolean {
	const value = key.trim();
	if (!value || !isTauriShell()) return false;
	try {
		localStorage.setItem(STEAM_API_KEY_STORAGE, value);
		return true;
	} catch {
		return false;
	}
}

export function clearSavedSteamApiKey(): void {
	if (!isTauriShell()) return;
	try {
		localStorage.removeItem(STEAM_API_KEY_STORAGE);
	} catch {
		/* storage unavailable — nothing to clear */
	}
}
