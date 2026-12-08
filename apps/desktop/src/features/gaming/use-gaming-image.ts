import { useEffect, useState } from "react";
import { CORE_BASE_URL } from "@/lib/api/config";
import { getLocalCapability } from "@/lib/api/local-capability";
import {
	readResponseBytes,
	type ByteProgress,
} from "@/features/gaming/read-response-bytes.js";

/**
 * Load one Gaming image with real byte progress and an explicit retry (v1.8.5).
 *
 * Engine-managed paths (`/gaming/artwork/…`, `/gaming/images/…`) are fetched
 * with the trusted-desktop capability. Public Steam-CDN images go through the
 * engine's allowlisted proxy so the bytes stay same-origin and their size is
 * known; without a capability (browser/LAN view) the raw URL is used and the
 * browser loads it directly.
 */

export type GamingImageState = "idle" | "loading" | "ready" | "error";

export interface GamingImageResource {
	src: string | null;
	state: GamingImageState;
	loaded: number;
	total: number | null;
	reload: () => void;
}

const STEAM_IMAGE_HOST =
	/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.steamstatic\.com\//i;

function isEnginePath(url: string): boolean {
	return url.startsWith("/gaming/");
}

function withRetry(url: string, attempt: number): string {
	if (attempt <= 0) return url;
	const separator = url.includes("?") ? "&" : "?";
	return `${url}${separator}vorynthRetry=${attempt}`;
}

export function useGamingImage(
	rawUrl: string | null | undefined,
	enabled = true,
): GamingImageResource {
	const [attempt, setAttempt] = useState(0);
	const [src, setSrc] = useState<string | null>(null);
	const [state, setState] = useState<GamingImageState>("idle");
	const [progress, setProgress] = useState<ByteProgress>({
		loaded: 0,
		total: null,
	});

	useEffect(() => {
		if (!rawUrl || !enabled) {
			setSrc(null);
			setState("idle");
			setProgress({ loaded: 0, total: null });
			return;
		}
		const capability = getLocalCapability();
		const enginePath = isEnginePath(rawUrl);
		const publicImage = !enginePath && STEAM_IMAGE_HOST.test(rawUrl);
		if (!enginePath && !publicImage) {
			setSrc(null);
			setState("error");
			return;
		}
		// No desktop capability: a public CDN image can render directly. Engine
		// files are protected, so they stay unavailable in that case.
		if (!capability) {
			if (publicImage) {
				setSrc(withRetry(rawUrl, attempt));
				setState("ready");
				setProgress({ loaded: 0, total: null });
			} else {
				setSrc(null);
				setState("error");
			}
			return;
		}

		const controller = new AbortController();
		let active = true;
		let objectUrl: string | null = null;
		setSrc(null);
		setState("loading");
		setProgress({ loaded: 0, total: null });

		const requestUrl = isEnginePath(rawUrl)
			? `${CORE_BASE_URL}${rawUrl}`
			: `${CORE_BASE_URL}/gaming/images/source?url=${encodeURIComponent(rawUrl)}`;

		void (async () => {
			try {
				const response = await fetch(requestUrl, {
					cache: "no-store",
					signal: controller.signal,
					headers: capability
						? { "X-Vorynth-Local-Capability": capability }
						: {},
				});
				if (!response.ok) {
					throw new Error(`image HTTP ${response.status}`);
				}
				const blob = await readResponseBytes(response, (next) => {
					if (active) setProgress(next);
				});
				objectUrl = URL.createObjectURL(blob);
				if (!active) {
					URL.revokeObjectURL(objectUrl);
					return;
				}
				setProgress({ loaded: blob.size, total: blob.size });
				setSrc(objectUrl);
				setState("ready");
			} catch {
				if (active) {
					setSrc(null);
					setState("error");
				}
			}
		})();

		return () => {
			active = false;
			controller.abort();
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [rawUrl, enabled, attempt]);

	return {
		src,
		state,
		loaded: progress.loaded,
		total: progress.total,
		reload: () => setAttempt((current) => current + 1),
	};
}
