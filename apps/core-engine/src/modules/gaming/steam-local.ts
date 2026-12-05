import { existsSync, opendirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";

/**
 * Local Steam library reader (v1.8.4, optional mode).
 *
 * Safety boundaries:
 * - Before the user opts in, only PRESENCE is checked: a known Steam directory
 *   and its `steamapps` folder must exist. No file inside is opened.
 * - After opt-in, only two well-known metadata shapes are read:
 *   `steamapps/libraryfolders.vdf` (which libraries exist) and
 *   `steamapps/appmanifest_<AppID>.acf` (one installed app's name/id).
 *   Never `loginusers.vdf`, `config.vdf`, `ssfn*`, `userdata`, cookies, tokens,
 *   or the Steam client UI/session.
 * - Every read is size-capped and every collection is count-capped. Parsing is
 *   a tiny bounded VDF tokenizer — no regex-over-whole-file, no eval, no
 *   recursive unbounded descent.
 * - Only validated numeric AppIDs that match their manifest filename are
 *   accepted; duplicates across libraries collapse to one entry.
 */

const MAX_VDF_BYTES = 1024 * 1024;
const MAX_ACF_BYTES = 256 * 1024;
const MAX_TOKEN_COUNT = 100_000;
const MAX_TOKEN_LENGTH = 4_096;
const MAX_DEPTH = 8;
const MAX_LIBRARIES = 16;
const MAX_MANIFESTS_PER_LIBRARY = 2_000;
const MAX_TOTAL_APPS = 5_000;
const MAX_APP_NAME_LENGTH = 200;
const APP_ID_RE = /^\d{1,10}$/;

export interface SteamLibraryApp {
	appId: string;
	name: string;
	/** Install folder from the manifest (not a full path). */
	installdir: string;
	/** Library root this manifest came from (for review/debugging). */
	library: string;
}

export interface SteamLibraryScan {
	/** Library roots that actually contain a `steamapps` directory. */
	libraries: string[];
	/** Deduplicated installed apps, sorted by name. */
	apps: SteamLibraryApp[];
	/** Duplicate AppIDs collapsed across libraries. */
	duplicates: number;
	/** Entries skipped because they were malformed or unreadable. */
	skipped: number;
}

export interface SteamPresence {
	detected: boolean;
	/** Internal only — the detected Steam root (not shown to the user). */
	root: string | null;
}

type VdfValue = string | VdfObject;
interface VdfObject {
	[key: string]: VdfValue;
}

/** Known Steam roots for this platform, most common first. */
export function defaultSteamRoots(
	env: NodeJS.ProcessEnv = process.env,
	platform: NodeJS.Platform = process.platform,
	home: string = homedir(),
): string[] {
	const roots: string[] = [];
	// Explicit root (custom installs, Flatpak overrides, isolated tests). It is
	// local configuration only — never received over HTTP.
	const explicit = env.VORYNTH_STEAM_ROOT?.trim();
	if (explicit) roots.push(explicit);
	if (platform === "win32") {
		for (const key of ["ProgramFiles(x86)", "ProgramFiles"] as const) {
			const base = env[key]?.trim();
			if (base) roots.push(join(base, "Steam"));
		}
		const local = env.LOCALAPPDATA?.trim();
		if (local) roots.push(join(local, "Steam"));
	} else if (platform === "darwin") {
		roots.push(join(home, "Library", "Application Support", "Steam"));
	} else {
		// Linux and the BSDs use the same XDG-ish layouts.
		roots.push(
			join(home, ".steam", "steam"),
			join(home, ".local", "share", "Steam"),
			// Flatpak distribution of the Steam client.
			join(home, ".var", "app", "com.valvesoftware.Steam", "data", "Steam"),
		);
	}
	return roots;
}

/**
 * Presence-only check. A root counts as present when its `steamapps` folder is
 * a directory — nothing inside is read. Safe to call before opt-in.
 */
export function detectSteamPresence(
	options: { roots?: string[] } = {},
): SteamPresence {
	const roots = options.roots ?? defaultSteamRoots();
	for (const root of roots) {
		if (!root) continue;
		const steamapps = join(root, "steamapps");
		try {
			if (existsSync(steamapps) && statSync(steamapps).isDirectory()) {
				return { detected: true, root };
			}
		} catch {
			// Unreadable candidates are simply not present.
		}
	}
	return { detected: false, root: null };
}

/**
 * Scan the detected Steam root after opt-in. Never throws: a malformed or
 * unreadable library yields a partial result with `skipped` incremented.
 */
export function scanSteamLibraries(root: string): SteamLibraryScan {
	const result: SteamLibraryScan = {
		libraries: [],
		apps: [],
		duplicates: 0,
		skipped: 0,
	};
	const rootPath = safeResolve(root);
	if (!rootPath) return result;

	const rootSteamapps = steamappsDirFor(rootPath);
	if (!rootSteamapps) return result;

	const libraryPaths = collectLibraries(rootPath, rootSteamapps, result);
	const byAppId = new Map<string, SteamLibraryApp>();

	for (const library of libraryPaths) {
		const steamapps = steamappsDirFor(library);
		if (!steamapps) {
			result.skipped += 1;
			continue;
		}
		result.libraries.push(library);
		const apps = readManifests(steamapps, library, result);
		for (const app of apps) {
			const existing = byAppId.get(app.appId);
			if (existing) {
				result.duplicates += 1;
				continue;
			}
			byAppId.set(app.appId, app);
			if (byAppId.size >= MAX_TOTAL_APPS) break;
		}
	}

	result.apps = [...byAppId.values()].sort((a, b) =>
		a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
	);
	return result;
}

/** Root + libraries listed in libraryfolders.vdf (new and legacy formats). */
function collectLibraries(
	root: string,
	rootSteamapps: string,
	result: SteamLibraryScan,
): string[] {
	const dirs: string[] = [root];
	const vdfPath = join(rootSteamapps, "libraryfolders.vdf");
	try {
		if (existsSync(vdfPath) && statSync(vdfPath).size <= MAX_VDF_BYTES) {
			const parsed = parseVdf(readFileSync(vdfPath, "utf8"));
			const libraryfolders = asObject(parsed.libraryfolders);
			if (libraryfolders) {
				for (const [key, value] of Object.entries(libraryfolders)) {
					let path: string | null = null;
					if (typeof value === "string") {
						// Legacy: "1" "/path/to/library"
						if (/^\d+$/.test(key)) path = value;
					} else {
						const raw = value.path;
						if (typeof raw === "string") path = raw;
					}
					if (!path) continue;
					const resolved = safeResolve(path);
					if (resolved) dirs.push(resolved);
					else result.skipped += 1;
					if (dirs.length >= MAX_LIBRARIES) break;
				}
			}
		} else if (existsSync(vdfPath)) {
			result.skipped += 1;
		}
	} catch {
		// A broken libraryfolders.vdf falls back to the root library only.
		result.skipped += 1;
	}

	const seen = new Set<string>();
	const unique: string[] = [];
	for (const dir of dirs) {
		const key = normalizePathKey(dir);
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(dir);
		if (unique.length >= MAX_LIBRARIES) break;
	}
	return unique;
}

/** Read and validate `appmanifest_<id>.acf` files in one library. */
function readManifests(
	steamapps: string,
	library: string,
	result: SteamLibraryScan,
): SteamLibraryApp[] {
	const out: SteamLibraryApp[] = [];
	let entries: string[] = [];
	try {
		// Stream directory entries with a hard cap, so a pathological library
		// folder can't force a huge in-memory listing.
		const dir = opendirSync(steamapps);
		try {
			for (;;) {
				const entry = dir.readSync();
				if (!entry) break;
				if (entries.length >= MAX_MANIFESTS_PER_LIBRARY) break;
				if (entry.isFile() && /^appmanifest_\d{1,10}\.acf$/i.test(entry.name)) {
					entries.push(entry.name);
				}
			}
		} finally {
			dir.closeSync();
		}
		entries = entries.sort();
	} catch {
		result.skipped += 1;
		return out;
	}

	for (const fileName of entries) {
		const filePath = join(steamapps, fileName);
		try {
			const stat = statSync(filePath);
			if (!stat.isFile() || stat.size > MAX_ACF_BYTES) {
				result.skipped += 1;
				continue;
			}
			const parsed = parseVdf(readFileSync(filePath, "utf8"));
			const appState = asObject(parsed.AppState);
			if (!appState) {
				result.skipped += 1;
				continue;
			}
			const app = manifestToApp(appState, fileName, library);
			if (!app) {
				result.skipped += 1;
				continue;
			}
			out.push(app);
		} catch {
			result.skipped += 1;
		}
	}
	return out;
}

function manifestToApp(
	state: VdfObject,
	fileName: string,
	library: string,
): SteamLibraryApp | null {
	const appId = typeof state.appid === "string" ? state.appid.trim() : "";
	const name = typeof state.name === "string" ? state.name.trim() : "";
	const installdir =
		typeof state.installdir === "string" ? state.installdir.trim() : "";
	if (!APP_ID_RE.test(appId) || appId === "0") return null;
	// The id must match its own manifest file name — guards against a misplaced
	// or hand-edited manifest claiming another app's identity.
	if (!fileName.toLowerCase().endsWith(`appmanifest_${appId}.acf`)) return null;
	if (!name || name.length > MAX_APP_NAME_LENGTH) return null;
	return { appId, name, installdir, library };
}

function steamappsDirFor(dir: string): string | null {
	const direct = join(dir, "steamapps");
	try {
		if (existsSync(direct) && statSync(direct).isDirectory()) return direct;
	} catch {
		/* fall through */
	}
	try {
		if (basename(dir) === "steamapps" && statSync(dir).isDirectory()) {
			return dir;
		}
	} catch {
		/* not a library */
	}
	return null;
}

function safeResolve(path: string): string | null {
	try {
		const resolved = resolve(path);
		return existsSync(resolved) ? resolved : null;
	} catch {
		return null;
	}
}

function normalizePathKey(path: string): string {
	const resolved = resolve(path);
	return process.platform === "linux" ? resolved : resolved.toLowerCase();
}

function asObject(value: VdfValue | undefined): VdfObject | null {
	return value && typeof value === "object" ? value : null;
}

// ── Bounded VDF parser ─────────────────────────────────────────────────────

/**
 * Tiny KeyValues (VDF/ACF) parser. Supports quoted strings, bare tokens,
 * nested objects, `//` comments, and standard escapes; enforces input size,
 * token count, token length, and nesting depth. Throws on malformed input so
 * callers can skip a broken file without crashing the app.
 */
export function parseVdf(input: string): VdfObject {
	if (typeof input !== "string" || input.length > MAX_VDF_BYTES) {
		throw new Error("VDF input is too large");
	}
	let pos = 0;
	let tokens = 0;

	const skipTrivia = (): void => {
		for (;;) {
			while (pos < input.length && /\s/.test(input[pos]!)) pos += 1;
			if (input.startsWith("//", pos)) {
				const end = input.indexOf("\n", pos);
				pos = end === -1 ? input.length : end + 1;
				continue;
			}
			return;
		}
	};

	const nextToken = (): string | null => {
		skipTrivia();
		if (pos >= input.length) return null;
		tokens += 1;
		if (tokens > MAX_TOKEN_COUNT) throw new Error("VDF has too many tokens");
		const char = input[pos]!;
		if (char === "{" || char === "}") {
			pos += 1;
			return char;
		}
		if (char === '"') {
			pos += 1;
			let out = "";
			while (pos < input.length) {
				const c = input[pos]!;
				if (c === '"') {
					pos += 1;
					return out;
				}
				if (c === "\\") {
					const escaped = input[pos + 1];
					if (escaped === "n") out += "\n";
					else if (escaped === "t") out += "\t";
					else if (escaped === "\\" || escaped === '"') out += escaped;
					else out += escaped ?? "";
					pos += 2;
				} else {
					out += c;
					pos += 1;
				}
				if (out.length > MAX_TOKEN_LENGTH) {
					throw new Error("VDF token is too long");
				}
			}
			throw new Error("Unterminated VDF string");
		}
		// Bare token (`#base`, numbers, unquoted keys).
		const start = pos;
		while (
			pos < input.length &&
			!/\s/.test(input[pos]!) &&
			input[pos] !== "{" &&
			input[pos] !== "}"
		) {
			pos += 1;
		}
		const token = input.slice(start, pos);
		if (token.length > MAX_TOKEN_LENGTH) {
			throw new Error("VDF token is too long");
		}
		return token;
	};

	const parseObject = (depth: number): VdfObject => {
		if (depth > MAX_DEPTH) throw new Error("VDF is nested too deeply");
		const obj: VdfObject = {};
		for (;;) {
			const key = nextToken();
			if (key === null || key === "}") return obj;
			if (key === "{") throw new Error("Unexpected VDF object");
			const value = nextToken();
			if (value === null) throw new Error("VDF value is missing");
			if (value === "{") {
				obj[key] = parseObject(depth + 1);
			} else if (value === "}") {
				throw new Error("VDF object ended unexpectedly");
			} else {
				obj[key] = value;
			}
		}
	};

	return parseObject(0);
}
