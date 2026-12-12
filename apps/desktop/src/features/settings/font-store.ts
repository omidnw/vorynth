import { create } from "zustand";
import { useAssetRegistry } from "@/plugins/asset-registry.js";
import { BUNDLED_CODES } from "@/i18n/locales.js";

/**
 * Font customization (v1.8.0, global + advanced v1.8.6).
 *
 * A global font family and a global text size apply everywhere. Advanced mode
 * adds overrides: one text size per viewport band and one family per UI
 * language. Once an override is set it stops following the global value; a
 * reset returns it to global. All values are device-local (localStorage).
 *
 * Applied by injecting a small <style> that overrides the --font-* /
 * --font-scale variables globals.css defines. Per-language families use
 * `:root[lang^="…"]` rules, and per-viewport sizes use media queries. Line
 * heights scale with --font-scale, so larger text never clips its lines.
 */

const STYLE_ID = "vorynth-user-fonts";
const FAMILY_KEY = "vorynth.fontFamily";
const GLOBAL_SCALE_KEY = "vorynth.fontScale";
const LANGUAGE_FAMILY_PREFIX = "vorynth.fontFamily.";
const VIEWPORT_SCALE_PREFIX = "vorynth.fontScale.";

export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.3;
export const FONT_SCALE_STEP = 0.05;
/** The `body-md` token size that the scale multiplies (px). */
export const BASE_BODY_FONT_PX = 16;

export type FontViewport = "compact" | "tablet" | "desktop" | "large";
export type ViewportScales = Partial<Record<FontViewport, number>>;

export const FONT_VIEWPORT_BREAKPOINTS: Record<
	FontViewport,
	{ min: number; max: number | null }
> = {
	compact: { min: 0, max: 640 },
	tablet: { min: 640, max: 1024 },
	desktop: { min: 1024, max: 1920 },
	large: { min: 1920, max: null },
};

export const FONT_VIEWPORTS: FontViewport[] = [
	"compact",
	"tablet",
	"desktop",
	"large",
];

export const DEFAULT_GLOBAL_SCALE = 1;

export function clampScale(value: number): number {
	if (!Number.isFinite(value)) return 1;
	return Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, value));
}

/** Convert a scale to the rendered body-text pixel size. */
export function scaleToPx(scale: number): number {
	return Math.round(BASE_BODY_FONT_PX * scale * 10) / 10;
}

/** Convert a pixel size to a clamped scale. */
export function pxToScale(px: number): number {
	return clampScale(px / BASE_BODY_FONT_PX);
}

function readStored(): {
	family: string | null;
	languageFamilies: Record<string, string>;
	globalScale: number;
	viewportScales: ViewportScales;
} {
	if (typeof window === "undefined") {
		return {
			family: null,
			languageFamilies: {},
			globalScale: DEFAULT_GLOBAL_SCALE,
			viewportScales: {},
		};
	}
	const storedGlobal = window.localStorage.getItem(GLOBAL_SCALE_KEY);
	const legacy = storedGlobal ? Number(storedGlobal) : Number.NaN;
	const globalScale = Number.isFinite(legacy)
		? clampScale(legacy)
		: DEFAULT_GLOBAL_SCALE;

	const viewportScales: ViewportScales = {};
	for (const viewport of FONT_VIEWPORTS) {
		const raw = window.localStorage.getItem(
			`${VIEWPORT_SCALE_PREFIX}${viewport}`,
		);
		const value = raw ? Number(raw) : Number.NaN;
		if (Number.isFinite(value)) viewportScales[viewport] = clampScale(value);
	}

	const languageFamilies: Record<string, string> = {};
	// Include imported locale catalogs too, not only the bundled ten.
	for (let index = 0; index < window.localStorage.length; index += 1) {
		const key = window.localStorage.key(index);
		if (!key?.startsWith(LANGUAGE_FAMILY_PREFIX)) continue;
		const code = key.slice(LANGUAGE_FAMILY_PREFIX.length);
		if (!/^[a-z][a-z-]{0,11}$/i.test(code)) continue;
		const value = window.localStorage.getItem(key);
		if (value) languageFamilies[code] = value;
	}

	return {
		family: window.localStorage.getItem(FAMILY_KEY) || null,
		languageFamilies,
		globalScale,
		viewportScales,
	};
}

export interface FontState {
	family: string | null;
	/** UI language code → font family (absent = follow global). */
	languageFamilies: Record<string, string>;
	globalScale: number;
	/** Viewport band → scale (absent = follow global size). */
	viewportScales: ViewportScales;
	setFamily: (family: string | null) => void;
	setLanguageFamily: (code: string, family: string | null) => void;
	setGlobalScale: (scale: number) => void;
	setViewportScale: (viewport: FontViewport, scale: number | null) => void;
	resetGlobalScale: () => void;
	reset: () => void;
}

/** Remove characters that could break out of a CSS font-family declaration. */
function cssFamily(family: string): string {
	return family.replace(/[^\p{L}\p{N} _.-]/gu, "").trim();
}

function mediaRules(
	globalScale: number,
	viewportScales: ViewportScales,
): string[] {
	const at = (viewport: FontViewport) =>
		viewportScales[viewport] ?? globalScale;
	return [
		`:root { --font-scale: ${globalScale}; }`,
		`@media (min-width: 640px) { :root { --font-scale: ${at("tablet")}; } }`,
		`@media (min-width: 1024px) { :root { --font-scale: ${at("desktop")}; } }`,
		`@media (min-width: 1920px) { :root { --font-scale: ${at("large")}; } }`,
	];
}

function apply(
	family: string | null,
	languageFamilies: Record<string, string>,
	globalScale: number,
	viewportScales: ViewportScales,
) {
	if (typeof document === "undefined") return;
	const rules: string[] = [];
	if (family) {
		rules.push(
			`:root { --font-body: ${cssFamily(family)}, ui-sans-serif, sans-serif; }`,
		);
	}
	for (const [code, value] of Object.entries(languageFamilies)) {
		const safeCode = code.replace(/[^a-z-]/gi, "");
		const safeFamily = cssFamily(value);
		if (!safeCode || !safeFamily) continue;
		rules.push(
			`:root[lang^="${safeCode}"] { --font-body: ${safeFamily}, ui-sans-serif, sans-serif; }`,
		);
	}
	rules.push(...mediaRules(globalScale, viewportScales));

	let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
	if (!el) {
		el = document.createElement("style");
		el.id = STYLE_ID;
		document.head.appendChild(el);
	}
	el.textContent = rules.join("\n");
}

export const useFontStore = create<FontState>((set, get) => {
	const stored = readStored();
	apply(
		stored.family,
		stored.languageFamilies,
		stored.globalScale,
		stored.viewportScales,
	);
	return {
		family: stored.family,
		languageFamilies: stored.languageFamilies,
		globalScale: stored.globalScale,
		viewportScales: stored.viewportScales,
		setFamily: (family) => {
			if (typeof window !== "undefined") {
				if (family) window.localStorage.setItem(FAMILY_KEY, family);
				else window.localStorage.removeItem(FAMILY_KEY);
			}
			apply(
				family,
				get().languageFamilies,
				get().globalScale,
				get().viewportScales,
			);
			set({ family });
		},
		setLanguageFamily: (code, family) => {
			const next = { ...get().languageFamilies };
			if (family) {
				next[code] = family;
				if (typeof window !== "undefined") {
					window.localStorage.setItem(
						`${LANGUAGE_FAMILY_PREFIX}${code}`,
						family,
					);
				}
			} else {
				delete next[code];
				if (typeof window !== "undefined") {
					window.localStorage.removeItem(`${LANGUAGE_FAMILY_PREFIX}${code}`);
				}
			}
			apply(get().family, next, get().globalScale, get().viewportScales);
			set({ languageFamilies: next });
		},
		setGlobalScale: (scale) => {
			const clamped = clampScale(scale);
			if (typeof window !== "undefined") {
				window.localStorage.setItem(GLOBAL_SCALE_KEY, String(clamped));
			}
			apply(
				get().family,
				get().languageFamilies,
				clamped,
				get().viewportScales,
			);
			set({ globalScale: clamped });
		},
		setViewportScale: (viewport, scale) => {
			const next = { ...get().viewportScales };
			if (scale === null) {
				delete next[viewport];
				if (typeof window !== "undefined") {
					window.localStorage.removeItem(`${VIEWPORT_SCALE_PREFIX}${viewport}`);
				}
			} else {
				const clamped = clampScale(scale);
				next[viewport] = clamped;
				if (typeof window !== "undefined") {
					window.localStorage.setItem(
						`${VIEWPORT_SCALE_PREFIX}${viewport}`,
						String(clamped),
					);
				}
			}
			apply(get().family, get().languageFamilies, get().globalScale, next);
			set({ viewportScales: next });
		},
		resetGlobalScale: () => {
			if (typeof window !== "undefined") {
				window.localStorage.removeItem(GLOBAL_SCALE_KEY);
				for (const viewport of FONT_VIEWPORTS) {
					window.localStorage.removeItem(`${VIEWPORT_SCALE_PREFIX}${viewport}`);
				}
			}
			apply(get().family, get().languageFamilies, DEFAULT_GLOBAL_SCALE, {});
			set({
				globalScale: DEFAULT_GLOBAL_SCALE,
				viewportScales: {},
			});
		},
		reset: () => {
			if (typeof window !== "undefined") {
				window.localStorage.removeItem(FAMILY_KEY);
				window.localStorage.removeItem(GLOBAL_SCALE_KEY);
				for (const viewport of FONT_VIEWPORTS) {
					window.localStorage.removeItem(`${VIEWPORT_SCALE_PREFIX}${viewport}`);
				}
				const codes = new Set([
					...BUNDLED_CODES,
					...Object.keys(get().languageFamilies),
				]);
				for (const code of codes) {
					window.localStorage.removeItem(`${LANGUAGE_FAMILY_PREFIX}${code}`);
				}
			}
			apply(null, {}, DEFAULT_GLOBAL_SCALE, {});
			set({
				family: null,
				languageFamilies: {},
				globalScale: DEFAULT_GLOBAL_SCALE,
				viewportScales: {},
			});
		},
	};
});

/**
 * Register a user-picked .woff2 font file so it becomes selectable. Registered
 * through the same store the Icon Pack uses (injects the @font-face), so the
 * family works fully offline once selected.
 */
export async function importCustomFont(file: File): Promise<string> {
	if (!file.name.toLowerCase().endsWith(".woff2")) {
		throw new Error("woff2-only");
	}
	const family = file.name.replace(/\.[a-z0-9]+$/i, "").trim() || "Custom font";
	const dataUrl = await fileToDataUrl(file);
	useAssetRegistry.getState().registerFont({ family, src: dataUrl });
	return family;
}

function fileToDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}
