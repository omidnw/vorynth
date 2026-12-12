import { beforeEach, describe, expect, it } from "vitest";
import {
	DEFAULT_GLOBAL_SCALE,
	FONT_SCALE_MAX,
	FONT_SCALE_MIN,
	pxToScale,
	scaleToPx,
	useFontStore,
} from "./font-store.js";

describe("font store (v1.8.6 global + advanced)", () => {
	beforeEach(() => {
		window.localStorage.clear();
		useFontStore.setState({
			family: null,
			languageFamilies: {},
			globalScale: DEFAULT_GLOBAL_SCALE,
			viewportScales: {},
		});
	});

	it("sets and persists the global family", () => {
		useFontStore.getState().setFamily("Inter");
		expect(useFontStore.getState().family).toBe("Inter");
		expect(window.localStorage.getItem("vorynth.fontFamily")).toBe("Inter");
	});

	it("clamps the global scale and exposes it in pixels", () => {
		useFontStore.getState().setGlobalScale(2.5);
		expect(useFontStore.getState().globalScale).toBe(FONT_SCALE_MAX);
		expect(scaleToPx(FONT_SCALE_MAX)).toBe(20.8);
		useFontStore.getState().setGlobalScale(0.1);
		expect(useFontStore.getState().globalScale).toBe(FONT_SCALE_MIN);
		expect(pxToScale(20)).toBe(1.25);
		expect(pxToScale(1000)).toBe(FONT_SCALE_MAX);
	});

	it("adds and removes a viewport override without touching global", () => {
		useFontStore.getState().setGlobalScale(1.1);
		useFontStore.getState().setViewportScale("large", 1.2);
		expect(useFontStore.getState().globalScale).toBe(1.1);
		expect(useFontStore.getState().viewportScales.large).toBe(1.2);
		expect(window.localStorage.getItem("vorynth.fontScale.large")).toBe("1.2");

		useFontStore.getState().setViewportScale("large", null);
		expect(useFontStore.getState().viewportScales.large).toBeUndefined();
		expect(window.localStorage.getItem("vorynth.fontScale.large")).toBeNull();
		expect(useFontStore.getState().globalScale).toBe(1.1);
	});

	it("keeps language families separate from the global font", () => {
		useFontStore.getState().setFamily("Inter");
		useFontStore.getState().setLanguageFamily("fa", "Vazirmatn");
		expect(useFontStore.getState().family).toBe("Inter");
		expect(useFontStore.getState().languageFamilies.fa).toBe("Vazirmatn");
		const style = document.getElementById("vorynth-user-fonts");
		expect(style?.textContent).toContain(':root[lang^="fa"]');
		expect(window.localStorage.getItem("vorynth.fontFamily.fa")).toBe(
			"Vazirmatn",
		);

		useFontStore.getState().setLanguageFamily("fa", null);
		expect(useFontStore.getState().languageFamilies.fa).toBeUndefined();
	});

	it("emits one media query per viewport band", () => {
		useFontStore.getState().setGlobalScale(1.05);
		useFontStore.getState().setViewportScale("tablet", 1.1);
		const style = document.getElementById("vorynth-user-fonts");
		expect(style?.textContent).toContain("@media (min-width: 640px)");
		expect(style?.textContent).toContain("@media (min-width: 1024px)");
		expect(style?.textContent).toContain("@media (min-width: 1920px)");
		expect(style?.textContent).toContain("--font-scale: 1.1");
	});

	it("resets the global size and every viewport override only", () => {
		useFontStore.getState().setFamily("Inter");
		useFontStore.getState().setGlobalScale(1.2);
		useFontStore.getState().setViewportScale("desktop", 1.25);
		useFontStore.getState().resetGlobalScale();
		expect(useFontStore.getState().globalScale).toBe(DEFAULT_GLOBAL_SCALE);
		expect(useFontStore.getState().viewportScales).toEqual({});
		expect(useFontStore.getState().family).toBe("Inter");
	});

	it("resets everything", () => {
		useFontStore.getState().setFamily("Inter");
		useFontStore.getState().setGlobalScale(1.2);
		useFontStore.getState().setViewportScale("tablet", 1.2);
		useFontStore.getState().setLanguageFamily("fa", "Vazirmatn");
		useFontStore.getState().reset();
		expect(useFontStore.getState()).toMatchObject({
			family: null,
			languageFamilies: {},
			globalScale: DEFAULT_GLOBAL_SCALE,
			viewportScales: {},
		});
	});
});
