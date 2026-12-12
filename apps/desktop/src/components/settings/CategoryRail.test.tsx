import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/i18n";
import {
	CategoryChips,
	CategoryRail,
	readCategoryIconMode,
} from "@/components/settings/CategoryRail.js";

vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: vi.fn(async () => ({})),
	patchSettings: vi.fn(async () => ({})),
}));

/**
 * Settings/Profile rail (v1.8.6) — main titles start collapsed, the arrow
 * expands sub-sections, clicking a title scrolls to its section without
 * expanding, and icon display is opt-in.
 */

function renderWithClient(ui: ReactElement) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
	);
}

const ITEMS = [
	{
		id: "general",
		label: "General",
		icon: "settings",
		children: [
			{ id: "appearance", label: "Appearance", icon: "palette" },
			{ id: "engine", label: "Engine Status", icon: "memory" },
		],
	},
	{
		id: "intelligence",
		label: "Intelligence",
		icon: "psychology",
		children: [
			{ id: "llmProvider", label: "Intelligence Provider", icon: "hub" },
			{ id: "usage", label: "Usage", icon: "monitoring" },
		],
	},
];

describe("CategoryRail sub-navigation", () => {
	it("starts collapsed and expands only from the arrow", async () => {
		const user = userEvent.setup();
		const onSelectItem = vi.fn();
		render(
			<CategoryRail
				items={ITEMS}
				activeId="general"
				onSelect={vi.fn()}
				onSelectItem={onSelectItem}
			/>,
		);

		expect(screen.queryByRole("button", { name: "Appearance" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Expand General" }));
		await user.click(
			await screen.findByRole("button", { name: "Engine Status" }),
		);
		expect(onSelectItem).toHaveBeenCalledWith("engine");

		await user.click(screen.getByRole("button", { name: "Collapse General" }));
		await waitFor(() =>
			expect(screen.queryByRole("button", { name: "Appearance" })).toBeNull(),
		);
	});

	it("scrolls to a title without expanding its sub-sections", async () => {
		const user = userEvent.setup();
		const onSelect = vi.fn();
		render(
			<CategoryRail items={ITEMS} activeId="general" onSelect={onSelect} />,
		);

		await user.click(screen.getByRole("button", { name: "General" }));
		expect(onSelect).toHaveBeenCalledWith("general");
		expect(screen.queryByRole("button", { name: "Appearance" })).toBeNull();
	});

	it("expands any other title from its arrow", async () => {
		const user = userEvent.setup();
		render(
			<CategoryRail items={ITEMS} activeId="general" onSelect={vi.fn()} />,
		);

		await user.click(
			screen.getByRole("button", { name: "Expand Intelligence" }),
		);
		expect(
			await screen.findByRole("button", { name: "Usage" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Intelligence Provider" }),
		).toBeInTheDocument();
	});

	it("shows no icons by default", () => {
		const { container } = render(
			<CategoryRail items={ITEMS} activeId="general" onSelect={vi.fn()} />,
		);
		expect(container.querySelector('[data-icon="settings"]')).toBeNull();
		expect(container.querySelector('[data-icon="palette"]')).toBeNull();
	});

	it("shows main, sub or both icons according to the mode", async () => {
		const user = userEvent.setup();
		const main = render(
			<CategoryRail
				items={ITEMS}
				activeId="general"
				onSelect={vi.fn()}
				iconMode="main"
			/>,
		);
		expect(
			main.container.querySelector('[data-icon="settings"]'),
		).not.toBeNull();
		expect(main.container.querySelector('[data-icon="palette"]')).toBeNull();
		main.unmount();

		const sub = render(
			<CategoryRail
				items={ITEMS}
				activeId="general"
				onSelect={vi.fn()}
				iconMode="sub"
			/>,
		);
		expect(sub.container.querySelector('[data-icon="settings"]')).toBeNull();
		await user.click(sub.getByRole("button", { name: "Expand General" }));
		expect(
			await waitFor(() => sub.container.querySelector('[data-icon="palette"]')),
		).not.toBeNull();
		sub.unmount();

		const both = render(
			<CategoryRail
				items={ITEMS}
				activeId="general"
				onSelect={vi.fn()}
				iconMode="both"
			/>,
		);
		expect(
			both.container.querySelector('[data-icon="settings"]'),
		).not.toBeNull();
		await user.click(both.getByRole("button", { name: "Expand General" }));
		expect(
			await waitFor(() =>
				both.container.querySelector('[data-icon="palette"]'),
			),
		).not.toBeNull();
	});

	it("treats an unknown stored mode as none", () => {
		expect(readCategoryIconMode("weird")).toBe("none");
		expect(readCategoryIconMode(undefined)).toBe("none");
		expect(readCategoryIconMode("both")).toBe("both");
	});
});

describe("CategoryChips long-hover sub-section menu", () => {
	it("reveals the sub-sections only after 1.5 seconds of hover", () => {
		vi.useFakeTimers();
		try {
			const onSelectItem = vi.fn();
			renderWithClient(
				<CategoryChips
					items={ITEMS}
					activeId="general"
					onSelect={vi.fn()}
					onSelectItem={onSelectItem}
				/>,
			);
			// The tip explains the gesture.
			expect(
				screen.getByText(/hover a section for 1.5 seconds/i),
			).toBeInTheDocument();

			const chip = screen.getByRole("button", { name: "Intelligence" });
			fireEvent.mouseEnter(chip);
			act(() => {
				vi.advanceTimersByTime(1499);
			});
			expect(screen.queryByRole("button", { name: "Usage" })).toBeNull();

			act(() => {
				vi.advanceTimersByTime(1);
			});
			expect(screen.getByRole("button", { name: "Usage" })).toBeInTheDocument();

			fireEvent.click(screen.getByRole("button", { name: "Usage" }));
			expect(onSelectItem).toHaveBeenCalledWith("usage");
		} finally {
			vi.useRealTimers();
		}
	});

	it("swaps the open popover in place while moving between sections", () => {
		vi.useFakeTimers();
		try {
			renderWithClient(
				<CategoryChips
					items={ITEMS}
					activeId="general"
					onSelect={vi.fn()}
					onSelectItem={vi.fn()}
				/>,
			);
			fireEvent.mouseEnter(
				screen.getByRole("button", { name: "Intelligence" }),
			);
			act(() => {
				vi.advanceTimersByTime(1500);
			});
			expect(screen.getByRole("button", { name: "Usage" })).toBeInTheDocument();

			// No extra delay: the same popover immediately shows General's items.
			fireEvent.mouseEnter(screen.getByRole("button", { name: "General" }));
			expect(
				screen.getByRole("button", { name: "Appearance" }),
			).toBeInTheDocument();
			expect(screen.queryByRole("button", { name: "Usage" })).toBeNull();
		} finally {
			vi.useRealTimers();
		}
	});

	it("does not open a submenu for a section with no children", () => {
		vi.useFakeTimers();
		try {
			renderWithClient(
				<CategoryChips
					items={[{ id: "plugins", label: "Plugins" }]}
					activeId="plugins"
					onSelect={vi.fn()}
				/>,
			);
			fireEvent.mouseEnter(screen.getByRole("button", { name: "Plugins" }));
			act(() => {
				vi.advanceTimersByTime(4000);
			});
			expect(screen.queryByRole("button", { name: "Usage" })).toBeNull();
		} finally {
			vi.useRealTimers();
		}
	});
});
