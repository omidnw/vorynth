/**
 * Immersive video fullscreen (v1.8.6).
 *
 * The fullscreen target is the player element itself (video + Vorynth's
 * controls), never the application window. The packaged macOS webview only
 * exposes the element API when Tauri compiles wry's `fullscreen` feature
 * (`macos-private-api` in Cargo.toml); the probe in the changelog notes showed
 * `requestFullscreen` is otherwise undefined.
 *
 * The caller always applies an in-window fill as well, so if a platform refuses
 * the request the player still expands inside the webview instead of failing
 * silently.
 */

interface WebkitFullscreenDocument extends Document {
	webkitFullscreenElement?: Element | null;
	webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
	webkitRequestFullscreen?: () => Promise<void> | void;
	webkitRequestFullScreen?: () => Promise<void> | void;
}

/** The element currently in browser fullscreen, prefixed API included. */
export function currentFullscreenElement(): Element | null {
	if (typeof document === "undefined") return null;
	const doc = document as WebkitFullscreenDocument;
	return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/** Leave browser element fullscreen, unprefixed or WebKit-prefixed. */
export async function exitBrowserFullscreen(): Promise<void> {
	if (typeof document === "undefined") return;
	const doc = document as WebkitFullscreenDocument;
	try {
		if (document.exitFullscreen) await document.exitFullscreen();
		else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
	} catch {
		// Esc/UI may have already exited it.
	}
}

/**
 * Request element fullscreen. Returns true when a request was accepted; WebKit
 * reports the actual change asynchronously, so the caller treats an accepted
 * call as success and lets the `fullscreenchange` event correct it.
 */
export async function requestBrowserFullscreen(
	element: HTMLElement,
): Promise<boolean> {
	const el = element as WebkitFullscreenElement;
	if (typeof document === "undefined") return false;
	if (typeof el.requestFullscreen === "function") {
		try {
			await el.requestFullscreen();
			return true;
		} catch {
			// Fall through to the prefixed API.
		}
	}
	const prefixed = el.webkitRequestFullscreen ?? el.webkitRequestFullScreen;
	if (typeof prefixed === "function") {
		try {
			prefixed.call(el);
			return true;
		} catch {
			return false;
		}
	}
	return false;
}
