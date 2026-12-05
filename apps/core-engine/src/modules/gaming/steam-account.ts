import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseVdf } from "./steam-local.js";
import type { SteamLocalAccount } from "@vorynth/types";

/**
 * Last-used local Steam account (v1.8.4, optional local mode).
 *
 * Why: the optional GetOwnedGames lookup needs a SteamID64, and asking a
 * non-technical user to find and type 17 digits is the main friction in "load
 * my Steam library". Steam already knows which accounts have signed in on this
 * device, so this reads that single metadata file and returns the last-used
 * account's ID + persona name.
 *
 * Boundaries:
 * - Called only after local mode is enabled and only for the trusted desktop
 *   (the caller's capability is checked before this runs).
 * - Reads only `config/loginusers.vdf`, size-capped. Never `config.vdf`,
 *   `ssfn*`, `userdata`, cookies, tokens, or the Steam client session.
 * - Never persisted, never logged, and never included in a response to an
 *   unauthenticated caller.
 * - The result is bounded and display-safe; a malformed or oversized file
 *   simply yields null, and the UI falls back to Advanced manual entry.
 */

/** `loginusers.vdf` is a small per-user list; cap it generously but firmly. */
const MAX_LOGINUSERS_BYTES = 256 * 1024;
const STEAM_ID_RE = /^\d{17}$/;
const MAX_PERSONA_LENGTH = 64;
const MAX_TIMESTAMP = 9_999_999_999_999;

type LoginUser = {
	steamId64: string;
	personaName: string;
	mostRecent: boolean;
	timestamp: number;
};

/**
 * Read the last-used account from a detected Steam root. Returns null when the
 * root/file is missing, unreadable, malformed, or has no valid account.
 */
export function detectSteamAccount(
	root: string | null | undefined,
): SteamLocalAccount | null {
	if (!root) return null;
	try {
		const file = join(root, "config", "loginusers.vdf");
		const stat = statSync(file);
		if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_LOGINUSERS_BYTES) {
			return null;
		}
		const parsed = parseVdf(readFileSync(file, "utf8"));
		const users = parsed.users;
		if (!users || typeof users !== "object") return null;

		let best: LoginUser | null = null;
		for (const [steamId64, value] of Object.entries(users)) {
			if (!STEAM_ID_RE.test(steamId64)) continue;
			if (!value || typeof value !== "object") continue;
			const personaName = sanitizePersona(
				typeof value.PersonaName === "string" ? value.PersonaName : "",
			);
			if (!personaName) continue;
			const user: LoginUser = {
				steamId64,
				personaName,
				mostRecent: value.MostRecent === "1",
				timestamp: parseTimestamp(value.timestamp),
			};
			if (isBetterCandidate(user, best)) best = user;
		}
		return best
			? { steamId64: best.steamId64, personaName: best.personaName }
			: null;
	} catch {
		return null;
	}
}

/** MostRecent wins; otherwise the newest sign-in timestamp; else the first. */
function isBetterCandidate(
	candidate: LoginUser,
	current: LoginUser | null,
): boolean {
	if (!current) return true;
	if (candidate.mostRecent !== current.mostRecent) return candidate.mostRecent;
	return candidate.timestamp > current.timestamp;
}

function parseTimestamp(value: unknown): number {
	if (typeof value !== "string" || !/^\d{1,14}$/.test(value.trim())) return 0;
	const parsed = Number(value.trim());
	return Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_TIMESTAMP
		? parsed
		: 0;
}

function sanitizePersona(value: string): string {
	const text = Array.from(value)
		.map((char) => {
			const code = char.codePointAt(0) ?? 0;
			return code < 0x20 || code === 0x7f ? " " : char;
		})
		.join("")
		.replace(/\s+/g, " ")
		.trim();
	return text.length > MAX_PERSONA_LENGTH
		? `${text.slice(0, MAX_PERSONA_LENGTH).trimEnd()}…`
		: text;
}
