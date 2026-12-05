import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { cwd } from "node:process";

/**
 * Resolves the directory where Vorynth stores local-first data (SQLite db,
 * generated reports, encrypted API keys, backups).
 *
 * Priority:
 *   1. `VORYNTH_DATA_DIR` env var (dev: `./data`, prod: set by Tauri to the
 *      platform app-data dir).
 *   2. `<cwd>/data` fallback.
 *
 * The directory is created on demand. Per project-details.md §32 the user owns
 * this directory and can export/delete it at will.
 */
export function resolveDataDir(env: NodeJS.ProcessEnv = process.env): string {
	const explicit = env.VORYNTH_DATA_DIR?.trim();
	const dir =
		explicit && explicit.length > 0 ? resolve(explicit) : join(cwd(), "data");
	mkdirSync(dir, { recursive: true });
	return dir;
}

export function resolveDbPath(env: NodeJS.ProcessEnv = process.env): string {
	return join(resolveDataDir(env), "vorynth.sqlite");
}

export function resolveBackupDir(env: NodeJS.ProcessEnv = process.env): string {
	const dir = join(resolveDataDir(env), "backups");
	mkdirSync(dir, { recursive: true });
	return dir;
}

/**
 * Media storage dir — bytes for article media the user has opted to keep
 * locally. Sits under the data dir so it travels with backups and is fully
 * user-owned (deleting this folder = "release all local media"). One
 * subdirectory per article id keeps cleanup simple on article delete.
 */
export function resolveMediaDir(env: NodeJS.ProcessEnv = process.env): string {
	const dir = join(resolveDataDir(env), "vorynth-media");
	mkdirSync(dir, { recursive: true });
	return dir;
}

/** Per-article media dir (created lazily by the media service). */
export function resolveArticleMediaDir(
	articleId: string,
	env: NodeJS.ProcessEnv = process.env,
): string {
	return join(resolveMediaDir(env), articleId);
}

/**
 * User-installed plugin bundles dir — one subdirectory per installed plugin
 * (`data/plugins/<id>/bundle.js` + `plugin.json`). Local-first install path:
 * dropping a plugin folder here (and pressing "Scan" in the app) installs it.
 * Sits under the data dir so it travels with backups and is fully user-owned.
 */
export function resolvePluginsDir(
	env: NodeJS.ProcessEnv = process.env,
): string {
	const dir = join(resolveDataDir(env), "plugins");
	mkdirSync(dir, { recursive: true });
	return dir;
}

export function resolveDirFor(
	file: string,
	_env: NodeJS.ProcessEnv = process.env,
): string {
	const dir = dirname(file);
	mkdirSync(dir, { recursive: true });
	return dir;
}

/**
 * Gaming cache dir (v1.8.4) — bounded local artwork/notes cache for the
 * bundled Gaming plugin. Sits under the data dir so it travels with backups
 * and stays fully user-owned: deleting this folder (or Settings → Gaming →
 * Clear cache) removes every cached image without touching followed games.
 */
export function resolveGamingDir(env: NodeJS.ProcessEnv = process.env): string {
	const dir = join(resolveDataDir(env), "gaming");
	mkdirSync(dir, { recursive: true });
	return dir;
}

/** Artwork files for followed games (bounded; one file per app id). */
export function resolveGamingArtworkDir(
	env: NodeJS.ProcessEnv = process.env,
): string {
	const dir = join(resolveGamingDir(env), "artwork");
	mkdirSync(dir, { recursive: true });
	return dir;
}

/** User-kept patch-note images (explicit save, never the cache). */
export function resolveGamingImagesDir(
	env: NodeJS.ProcessEnv = process.env,
): string {
	const dir = join(resolveGamingDir(env), "images");
	mkdirSync(dir, { recursive: true });
	return dir;
}
