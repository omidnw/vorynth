/**
 * Steam URL classification (v1.8.4).
 *
 * Shared by the external-link guard and the "open in the Steam client" action,
 * so both agree on what counts as an official Steam address.
 */

/** Official Valve/Steam domains — everything else is "miscellaneous". */
const STEAM_DOMAINS = [
	"steampowered.com",
	"steamcommunity.com",
	"steamstatic.com",
	"valvesoftware.com",
	"steamgames.com",
	"steam.tv",
];

/** A link is safe to offer: http(s), bounded, no embedded credentials. */
export function isSafeExternalUrl(raw: string): boolean {
	if (typeof raw !== "string" || raw.length === 0 || raw.length > 2_048) {
		return false;
	}
	try {
		const url = new URL(raw);
		return (
			(url.protocol === "https:" || url.protocol === "http:") &&
			!url.username &&
			!url.password
		);
	} catch {
		return false;
	}
}

/** Verified means https on an official Valve/Steam domain. */
export function isVerifiedSteamUrl(raw: string): boolean {
	if (!isSafeExternalUrl(raw)) return false;
	try {
		const url = new URL(raw);
		if (url.protocol !== "https:") return false;
		const host = url.hostname.toLowerCase();
		return STEAM_DOMAINS.some(
			(domain) => host === domain || host.endsWith(`.${domain}`),
		);
	} catch {
		return false;
	}
}
