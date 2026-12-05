import { Injectable, Logger } from "@nestjs/common";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveDataDir } from "../../db/paths.js";

/**
 * Trusted-desktop capability for private Gaming operations (v1.8.4).
 *
 * Why: CORS/Origin/loopback are not authorization. Arbitrary web pages, LAN
 * clients, and any non-browser HTTP client can reach the engine when network
 * mode is enabled. Private local-Steam reads and consent/import mutations
 * therefore require an unforgeable per-process secret:
 *
 * - Generated with `crypto.randomBytes(32)` at engine bootstrap.
 * - Delivered to the desktop only through the Tauri IPC command
 *   `local_capability`, which reads a mode-0600 handoff file and deletes it.
 * - Never returned by an HTTP endpoint, never logged, never stored in the DB
 *   or app settings, never placed in a URL.
 * - Missing/mismatched proof fails closed (403).
 *
 * This is not the Steam account-token boundary (no account auth ships); it is
 * a local service capability proving the caller is the trusted desktop shell.
 */
export const LOCAL_CAPABILITY_HEADER = "x-vorynth-local-capability";
export const LOCAL_CAPABILITY_FILE = ".local-capability";
const MIN_TOKEN_LENGTH = 32;

@Injectable()
export class LocalCapabilityService {
	private readonly logger = new Logger("GamingSecurity");
	private readonly token: string;

	constructor() {
		const provided = process.env.VORYNTH_LOCAL_CAPABILITY?.trim() ?? "";
		this.token =
			provided.length >= MIN_TOKEN_LENGTH
				? provided
				: randomBytes(32).toString("base64url");

		// Jest sets NODE_ENV=test; tests must never write into the real data dir.
		if (process.env.NODE_ENV !== "test") {
			try {
				const path = join(resolveDataDir(), LOCAL_CAPABILITY_FILE);
				writeFileSync(path, this.token, { mode: 0o600 });
				chmodSync(path, 0o600);
			} catch (err) {
				// Fail closed: without the handoff the desktop cannot authorize
				// private routes, but public Gaming keeps working.
				this.logger.warn(
					`local capability handoff could not be written: ${
						err instanceof Error ? err.message : String(err)
					}`,
				);
			}
		}
	}

	/** Constant-time check of the private-route capability header. */
	isAuthorized(
		headers: Record<string, string | string[] | undefined> | undefined,
	): boolean {
		const raw = headers?.[LOCAL_CAPABILITY_HEADER];
		const value = Array.isArray(raw) ? raw[0] : raw;
		if (!value) return false;
		const supplied = Buffer.from(value, "utf8");
		const expected = Buffer.from(this.token, "utf8");
		return (
			supplied.length === expected.length && timingSafeEqual(supplied, expected)
		);
	}
}
