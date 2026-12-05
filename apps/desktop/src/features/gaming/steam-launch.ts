import { isTauriShell } from "@/features/plugins/plugins-folder.js";
import { isVerifiedSteamUrl } from "@/lib/steam-url.js";

/**
 * Click-only Steam client action (v1.8.4).
 *
 * The engine can't launch GUI apps, and the Steam client exposes no supported
 * local search/news API — so the only honest action is opening the real Steam
 * client at the game, after the user clicks. We pass a strict
 * `steam://store/<AppID>` URI to a Tauri command that accepts only that shape
 * and a numeric AppID. No browser fallback, no hidden tab: outside the packaged
 * shell the call is a no-op so development never navigates away.
 */
export async function openSteamApp(appId: string): Promise<boolean> {
	if (!/^\d{1,10}$/.test(appId) || !isTauriShell()) return false;
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		await invoke("open_steam_uri", { uri: `steam://store/${appId}` });
		return true;
	} catch {
		return false;
	}
}

/**
 * Open one Steam web page inside the real Steam client (v1.8.4).
 *
 * Used by "Read on Steam" when a Steam client is detected: `steam://openurl/`
 * opens the page in Steam's own browser instead of the system browser. Only
 * https pages on official Valve/Steam domains are accepted, both here and in
 * the Rust command.
 */
export async function openSteamNote(url: string): Promise<boolean> {
	if (!isVerifiedSteamUrl(url) || !isTauriShell()) return false;
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		await invoke("open_steam_uri", { uri: `steam://openurl/${url}` });
		return true;
	} catch {
		return false;
	}
}

/** Open the real Steam client's store front (click-only fallback). */
export async function openSteamStore(): Promise<boolean> {
	if (!isTauriShell()) return false;
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		await invoke("open_steam_uri", { uri: "steam://open/store" });
		return true;
	} catch {
		return false;
	}
}
