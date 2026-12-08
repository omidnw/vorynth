/**
 * Byte/duration formatting for the Storage & Usage settings (v1.8.0).
 *
 * Plain base-1024 units — the numbers the user sees match what the OS file
 * manager reports.
 */
export { formatBytes } from "@/lib/format-bytes.js";

/** Seconds → "3h 12m" / "45m" / "42s". */
export function formatDuration(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
	const s = Math.floor(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = s % 60;
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m ${sec}s`;
	return `${sec}s`;
}
