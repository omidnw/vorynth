import { useEffect, useState } from "react";
import { CORE_BASE_URL } from "@/lib/api/config";
import { getLocalCapability } from "@/lib/api/local-capability";

/**
 * Resolve a game's artwork to something an `<img>` can display.
 *
 * The engine serves its locally cached artwork at `/gaming/artwork/:appId`.
 * For a game that came from the local Steam library, that endpoint is protected
 * by the trusted-desktop capability: a bare `<img src>` cannot send the header,
 * so the image would 404 even though the bytes exist. This hook performs the
 * sanctioned authorized fetch (same header as `apiFetch`) and hands the UI a
 * temporary object URL. Public provider URLs are trusted only on Steam's image
 * CDN; anything else is ignored rather than fetched.
 */

const ENGINE_ARTWORK_PREFIX = "/gaming/artwork/";
const ENGINE_IMAGE_PREFIX = "/gaming/images/";
const STEAM_IMAGE_HOST =
	/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.steamstatic\.com\//i;

export function useGamingArtwork(rawUrl: string | null): string | null {
	const [src, setSrc] = useState<string | null>(null);

	useEffect(() => {
		setSrc(null);
		if (!rawUrl) return;

		// Not an engine-managed file: only use a trusted Steam CDN image URL
		// directly. Never fetch or display an arbitrary URL.
		if (
			!rawUrl.startsWith(ENGINE_ARTWORK_PREFIX) &&
			!rawUrl.startsWith(ENGINE_IMAGE_PREFIX)
		) {
			if (STEAM_IMAGE_HOST.test(rawUrl)) setSrc(rawUrl);
			return;
		}

		const capability = getLocalCapability();
		const controller = new AbortController();
		let active = true;
		let objectUrl: string | null = null;

		void (async () => {
			try {
				const res = await fetch(`${CORE_BASE_URL}${rawUrl}`, {
					cache: "no-store",
					signal: controller.signal,
					headers: capability
						? { "X-Vorynth-Local-Capability": capability }
						: {},
				});
				if (!res.ok) throw new Error(`artwork HTTP ${res.status}`);
				const blob = await res.blob();
				objectUrl = URL.createObjectURL(blob);
				if (!active) {
					URL.revokeObjectURL(objectUrl);
					return;
				}
				setSrc(objectUrl);
			} catch {
				if (active) setSrc(null);
			}
		})();

		return () => {
			active = false;
			controller.abort();
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [rawUrl]);

	return src;
}
