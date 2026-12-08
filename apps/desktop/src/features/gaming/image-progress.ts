import type { TFunction } from "i18next";
import { formatBytes } from "@/lib/format-bytes.js";

/**
 * Shared size/remaining labels for Gaming image loading and downloads
 * (v1.8.5). When the server omitted a length, only the downloaded amount is
 * shown; never invent a total.
 */

export function imageProgressPercent(
	loaded: number,
	total: number | null,
): number | null {
	if (!total || total <= 0) return null;
	return Math.min(100, Math.max(0, Math.round((loaded / total) * 100)));
}

export function imageProgressLabel(
	loaded: number,
	total: number | null,
	t: TFunction,
): string {
	if (!total || total <= 0) {
		return t("gaming.imageSizeUnknown", { loaded: formatBytes(loaded) });
	}
	const percent = imageProgressPercent(loaded, total) ?? 0;
	const remaining = Math.max(0, total - loaded);
	return `${t("gaming.imageSizeProgress", {
		loaded: formatBytes(loaded),
		total: formatBytes(total),
		percent,
	})} · ${t("gaming.imageRemaining", {
		remaining: formatBytes(remaining),
	})}`;
}
