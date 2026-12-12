import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@/i18n";
import { FontSection } from "@/features/settings/FontSection.js";
import {
	DEFAULT_GLOBAL_SCALE,
	useFontStore,
} from "@/features/settings/font-store.js";

/**
 * Font settings (v1.8.6) — global size in pixels, advanced per-viewport
 * overrides, and advanced per-language families.
 */
describe("FontSection global + advanced", () => {
	beforeEach(() => {
		window.localStorage.clear();
		useFontStore.setState({
			family: null,
			languageFamilies: {},
			globalScale: DEFAULT_GLOBAL_SCALE,
			viewportScales: {},
		});
	});

	it("shows the global size in pixels and hides advanced by default", () => {
		render(<FontSection />);
		expect(
			screen.getByRole("slider", { name: "Global text size" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("spinbutton", { name: "Body text size in pixels" }),
		).toHaveValue(16);
		expect(
			screen.queryByRole("slider", { name: "Large (1920px and up)" }),
		).toBeNull();

		fireEvent.click(
			screen.getByRole("switch", { name: "Advanced per-viewport sizes" }),
		);
		expect(
			screen.getByRole("slider", { name: "Large (1920px and up)" }),
		).toBeInTheDocument();
	});

	it("enters a pixel size for the global value", async () => {
		render(<FontSection />);
		const input = screen.getByRole("spinbutton", {
			name: "Body text size in pixels",
		});
		fireEvent.change(input, { target: { value: "17.6" } });
		expect(useFontStore.getState().globalScale).toBeCloseTo(1.1);
	});

	it("sets a viewport override and returns it to global", async () => {
		const user = userEvent.setup();
		render(<FontSection />);
		fireEvent.click(
			screen.getByRole("switch", { name: "Advanced per-viewport sizes" }),
		);

		fireEvent.change(
			screen.getByRole("slider", { name: "Large (1920px and up)" }),
			{ target: { value: "1.2" } },
		);
		expect(useFontStore.getState().viewportScales.large).toBeCloseTo(1.2);
		expect(useFontStore.getState().globalScale).toBe(DEFAULT_GLOBAL_SCALE);

		await user.click(screen.getByRole("button", { name: "Use global" }));
		expect(useFontStore.getState().viewportScales.large).toBeUndefined();
	});

	it("reveals per-language font overrides in advanced mode", async () => {
		render(<FontSection />);
		expect(
			screen.queryByRole("button", { name: "Language fonts: Persian" }),
		).toBeNull();

		fireEvent.click(
			screen.getByRole("switch", { name: "Advanced per-language fonts" }),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Language fonts: Persian" }),
			).toBeInTheDocument(),
		);
	});
});
