import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import "@/i18n"; // register the react-i18next instance (English catalog)
import { SettingsPage } from "@/pages/SettingsPage.js";
import { CHIPS_TIP_ID } from "@/components/settings/CategoryRail.js";

// API + Tauri shell layers mocked; the page (categories, rail, search) is real.
const mocks = vi.hoisted(() => ({
	fetchSettings: vi.fn(),
	patchSettings: vi.fn(),
	fetchEngineStatus: vi.fn(),
	verifyLlm: vi.fn(),
	fetchProviders: vi.fn(),
	fetchMode: vi.fn(),
	fetchStatus: vi.fn(),
	saveProvider: vi.fn(),
	fetchProviderModels: vi.fn(),
	verifyProviderById: vi.fn(),
	fetchProviderUsage: vi.fn(),
	deleteProvider: vi.fn(),
	activateProvider: vi.fn(),
	setMode: vi.fn(),
	fetchNetworkInfo: vi.fn(),
	fetchUsage: vi.fn(),
	resetUsage: vi.fn(),
	exportBackup: vi.fn(),
	restoreBackup: vi.fn(),
	deleteAllData: vi.fn(),
	listBackups: vi.fn(),
	deleteBackup: vi.fn(),
	isTauriShell: vi.fn(() => false),
	invoke: vi.fn(),
}));

vi.mock("@/features/history/history-api.js", () => ({
	fetchSettings: mocks.fetchSettings,
	patchSettings: mocks.patchSettings,
}));

vi.mock("@/features/brief/brief-api.js", () => ({
	fetchEngineStatus: mocks.fetchEngineStatus,
	verifyLlm: mocks.verifyLlm,
}));

vi.mock("@/features/llm/llm-api.js", () => ({
	fetchProviders: mocks.fetchProviders,
	fetchMode: mocks.fetchMode,
	fetchStatus: mocks.fetchStatus,
	saveProvider: mocks.saveProvider,
	fetchProviderModels: mocks.fetchProviderModels,
	verifyProviderById: mocks.verifyProviderById,
	fetchProviderUsage: mocks.fetchProviderUsage,
	deleteProvider: mocks.deleteProvider,
	activateProvider: mocks.activateProvider,
	setMode: mocks.setMode,
}));

vi.mock("@/features/llm/usage-api.js", () => ({
	fetchUsage: mocks.fetchUsage,
	resetUsage: mocks.resetUsage,
}));

vi.mock("@/features/network/network-api.js", () => ({
	fetchNetworkInfo: mocks.fetchNetworkInfo,
}));

vi.mock("@/features/backup/backup-api.js", () => ({
	exportBackup: mocks.exportBackup,
	restoreBackup: mocks.restoreBackup,
	deleteAllData: mocks.deleteAllData,
	listBackups: mocks.listBackups,
	deleteBackup: mocks.deleteBackup,
}));

vi.mock("@/features/plugins/plugins-folder.js", () => ({
	isTauriShell: mocks.isTauriShell,
}));

vi.mock("@tauri-apps/api/core", () => ({
	invoke: mocks.invoke,
}));

// No runtime UI plugins contribute settings sections in this test.
// Gaming's own settings card is covered in GamingSection.test; stub it here so
// this page-shell test never issues Gaming network calls.
vi.mock("@/features/settings/GamingSection.js", () => ({
	GamingSection: () => null,
}));

vi.mock("@/features/plugins/PluginSettingsSections.js", () => ({
	PluginSettingsSections: () => null,
}));

const EMPTY_USAGE = {
	totalRequests: 0,
	totalTokens: 0,
	promptTokens: 0,
	completionTokens: 0,
	failedRequests: 0,
	byOperation: {},
	byProvider: {},
	last30d: { requests: 0, tokens: 0 },
	windowStart: new Date(0).toISOString(),
};

function renderSettingsPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter initialEntries={["/settings"]}>
				<SettingsPage />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	mocks.fetchSettings.mockResolvedValue({});
	mocks.patchSettings.mockResolvedValue({});
	mocks.fetchEngineStatus.mockResolvedValue({
		ready: true,
		version: "test",
		llm: { configured: false, providerKind: null, mode: "news" },
		sources: { total: 0, enabled: 0 },
		articles: { total: 0 },
	});
	mocks.verifyLlm.mockResolvedValue({ ok: true });
	mocks.fetchProviders.mockResolvedValue([]);
	mocks.fetchMode.mockResolvedValue({ mode: "news" });
	mocks.fetchStatus.mockResolvedValue({
		configured: false,
		providerKind: null,
		rateLimit: { capacity: 5, inFlight: 0, spacingMs: 12000 },
		unavailableReason: "not-configured",
	});
	mocks.fetchUsage.mockResolvedValue(EMPTY_USAGE);
	mocks.resetUsage.mockResolvedValue(undefined);
	mocks.saveProvider.mockResolvedValue({});
	mocks.verifyProviderById.mockResolvedValue({ ok: true, kind: "opencode" });
	mocks.fetchProviderUsage.mockResolvedValue({
		providerId: "p1",
		kind: "opencode",
		plan: "go",
		meters: null,
		error: null,
		fetchedAt: Date.now(),
	});
	mocks.fetchProviderModels.mockResolvedValue({
		providerId: "p1",
		kind: "gemini",
		source: "api",
		models: [
			{
				id: "gemini-2.0-flash",
				label: "Gemini 2.0 Flash",
				description: "Fast model",
				textGeneration: true,
				tags: ["fast", "vision"],
				contextWindow: 1000,
				maxOutputTokens: 100,
				deprecated: false,
			},
			{
				id: "text-embedding-004",
				label: "Embedding",
				description: null,
				textGeneration: false,
				tags: ["embedding"],
				contextWindow: null,
				maxOutputTokens: null,
				deprecated: false,
			},
		],
		fetchedAt: 1,
		error: null,
	});
	mocks.deleteProvider.mockResolvedValue(undefined);
	mocks.activateProvider.mockResolvedValue(undefined);
	mocks.setMode.mockResolvedValue(undefined);
	mocks.fetchNetworkInfo.mockResolvedValue({
		accessMode: "local",
		allowedIps: [],
		host: "127.0.0.1",
		port: 34117,
		lanIps: [],
		backendUrl: "http://127.0.0.1:34117",
	});
	mocks.exportBackup.mockResolvedValue({
		path: "",
		sizeBytes: 0,
		createdAt: "",
	});
	mocks.restoreBackup.mockResolvedValue(undefined);
	mocks.deleteAllData.mockResolvedValue(undefined);
	mocks.listBackups.mockResolvedValue({ backups: [] });
	mocks.deleteBackup.mockResolvedValue(undefined);
	mocks.invoke.mockResolvedValue(undefined);
});

describe("SettingsPage — category rail + search (category chrome)", () => {
	it("renders the category rail with all five category labels", () => {
		const { container } = renderSettingsPage();
		// The rail and the narrow-screen chips row both render a button per
		// category (the rail is hidden below lg, chips above lg) — assert each
		// label is present in the navigation.
		const nav = container.querySelector("nav[aria-label='Settings']");
		expect(nav).not.toBeNull();
		for (const label of [
			"General",
			"Intelligence",
			"Data & Health",
			"Sources",
			"Plugins",
		]) {
			const buttons = within(nav as HTMLElement).getAllByRole("button", {
				name: label,
			});
			expect(buttons.length).toBeGreaterThan(0);
		}
		// And every category group heading is visible on first render.
		expect(
			screen.getByRole("heading", { name: "General" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Data & Health" }),
		).toBeInTheDocument();
	});

	it("sits the rail inside the settings page alongside the search box", () => {
		renderSettingsPage();
		expect(
			screen.getByRole("searchbox", { name: "Search settings…" }),
		).toBeInTheDocument();
	});

	it("keeps the floating search below the header after Enter", async () => {
		const user = userEvent.setup();
		const scrollTo = vi
			.spyOn(window, "scrollTo")
			.mockImplementation(() => undefined);
		renderSettingsPage();
		const input = screen.getByRole("searchbox", { name: "Search settings…" });
		await user.type(input, "retention{Enter}");

		await waitFor(() => {
			const sticky = input.closest(".sticky");
			expect(sticky).not.toBeNull();
			expect(sticky?.className).toContain("top-20");
			expect(sticky?.className).not.toContain("top-4");
		});
		expect(scrollTo).toHaveBeenCalled();
		// Follow mode shows which match of the list is active.
		expect(await screen.findByText(/1 of 1/)).toBeInTheDocument();
		scrollTo.mockRestore();
	});

	it("jump mode scrolls once without pinning the search", async () => {
		mocks.fetchSettings.mockResolvedValue({
			"ui.sectionSearchMode": "jump",
		});
		const user = userEvent.setup();
		const scrollTo = vi
			.spyOn(window, "scrollTo")
			.mockImplementation(() => undefined);
		renderSettingsPage();

		const group = await screen.findByRole("group", { name: "Section search" });
		await waitFor(() =>
			expect(
				within(group).getByRole("button", { name: "Jump to first match" }),
			).toHaveAttribute("aria-pressed", "true"),
		);

		const input = screen.getByRole("searchbox", { name: "Search settings…" });
		await user.type(input, "retention{Enter}");

		expect(input.closest(".sticky")).toBeNull();
		expect(screen.queryByText(/1 of 1/)).toBeNull();
		expect(scrollTo).toHaveBeenCalledTimes(1);
		scrollTo.mockRestore();
	});

	it("filters categories when typing in the search box", async () => {
		const user = userEvent.setup();
		const { container } = renderSettingsPage();
		const input = screen.getByRole("searchbox", { name: "Search settings…" });
		await user.type(input, "retention");

		// "retention" matches only Data & Health; every other category hides.
		expect(container.querySelector("#settings-general")).toHaveClass("hidden");
		expect(container.querySelector("#settings-intelligence")).toHaveClass(
			"hidden",
		);
		expect(container.querySelector("#settings-sources")).toHaveClass("hidden");
		expect(container.querySelector("#settings-data")).not.toHaveClass("hidden");

		// The rail dims the categories with no matching sections.
		const dimmed = screen
			.getAllByRole("button", { name: "General" })
			.map((b) => b.className)
			.join(" ");
		expect(dimmed).toContain("opacity-40");
		const matched = screen
			.getAllByRole("button", { name: "Data & Health" })
			.map((b) => b.className)
			.join(" ");
		expect(matched).not.toContain("opacity-40");
	});

	it("shows the no-results line when nothing matches the query", async () => {
		const user = userEvent.setup();
		renderSettingsPage();
		const input = screen.getByRole("searchbox", { name: "Search settings…" });
		await user.type(input, "zzzz-no-such-setting");
		expect(screen.getByText("No matches")).toBeInTheDocument();
	});

	it("clearing the search box restores every category", async () => {
		const user = userEvent.setup();
		const { container } = renderSettingsPage();
		const input = screen.getByRole("searchbox", { name: "Search settings…" });
		await user.type(input, "retention");
		expect(container.querySelector("#settings-general")).toHaveClass("hidden");
		await user.clear(input);
		expect(container.querySelector("#settings-general")).not.toHaveClass(
			"hidden",
		);
	});
});

describe("SettingsPage — LLM provider form (v1.8.1)", () => {
	it("Ollama cloud shows the API key + ollama.com default and saves both", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		await user.click(screen.getByRole("button", { name: "Add Provider" }));
		await user.click(screen.getByRole("button", { name: "Ollama" }));

		// Local is the default mode — no API key field yet.
		expect(screen.queryByPlaceholderText("paste key…")).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Cloud" }));

		// Cloud reveals the key field + defaults the base URL to ollama.com.
		const keyInput = screen.getByPlaceholderText("paste key…");
		await user.type(keyInput, "sk-ollama-cloud");
		expect(
			screen.getByPlaceholderText("https://ollama.com"),
		).toBeInTheDocument();

		// v1.9.0 — the model name is required; type it before saving. Its
		// placeholder is an example ("e.g. llama3.2"), never a preselected value.
		await user.type(screen.getByPlaceholderText(/llama3.2/), "llama3.3");
		await user.click(screen.getByRole("button", { name: "Save Provider" }));
		expect(mocks.saveProvider).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "ollama",
				apiKey: "sk-ollama-cloud",
				baseUrl: "https://ollama.com",
				defaultModel: "llama3.3",
				enabled: true,
			}),
		);
	});

	it("Ollama local keeps the localhost default and stores no key", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		await user.click(screen.getByRole("button", { name: "Add Provider" }));
		await user.click(screen.getByRole("button", { name: "Ollama" }));
		// v1.9.0 — the model name is required; type it before saving.
		await user.type(screen.getByPlaceholderText(/llama3.2/), "llama3.3");
		await user.click(screen.getByRole("button", { name: "Save Provider" }));

		expect(mocks.saveProvider).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "ollama",
				apiKey: undefined,
				baseUrl: "http://localhost:11434",
				defaultModel: "llama3.3",
			}),
		);
	});

	it("OpenAI shows the base URL field with the official-API hint", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		await user.click(screen.getByRole("button", { name: "Add Provider" }));
		await user.click(screen.getByRole("button", { name: "OpenAI" }));

		expect(
			screen.getByPlaceholderText("https://api.openai.com/v1"),
		).toBeInTheDocument();
		expect(screen.getByText(/official OpenAI API/i)).toBeInTheDocument();

		await user.type(screen.getByPlaceholderText("paste key…"), "sk-openai");
		// v1.9.0 — the model name is required; type it before saving.
		await user.type(screen.getByPlaceholderText(/gpt-4o-mini/), "gpt-4o-mini");
		await user.click(screen.getByRole("button", { name: "Save Provider" }));
		expect(mocks.saveProvider).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "openai",
				apiKey: "sk-openai",
				baseUrl: undefined,
				defaultModel: "gpt-4o-mini",
			}),
		);
	});

	it("blocks saving a provider with an empty model name (v1.9.0)", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		await user.click(screen.getByRole("button", { name: "Add Provider" }));
		await user.click(screen.getByRole("button", { name: "Gemini" }));
		await user.click(screen.getByRole("button", { name: "Save Provider" }));

		// The inline error shows and nothing is persisted.
		expect(screen.getByText("Enter the model name.")).toBeInTheDocument();
		expect(mocks.saveProvider).not.toHaveBeenCalled();

		// Typing a model clears the error; the next Save goes through.
		await user.type(
			screen.getByPlaceholderText(/gemini-2.0-flash/),
			"gemini-2.0-flash",
		);
		expect(screen.queryByText("Enter the model name.")).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Save Provider" }));
		expect(mocks.saveProvider).toHaveBeenCalledTimes(1);
	});

	it("advanced on reveals the Developer section with the backend URL", async () => {
		mocks.fetchSettings.mockResolvedValue({
			"ui.showAdvancedFeatures": true,
			"network.accessMode": "local",
			"network.allowedIps": "",
		});
		renderSettingsPage();

		// "Developer" also exists in the rail's sub-navigation now, so wait for
		// the card's own content instead of the shared label.
		expect(await screen.findByText("Backend URL")).toBeInTheDocument();
		// v1.8.1 — the engine serves the app too, so the frontend URL is the
		// SAME http://ip:port address as the backend (not tauri://…).
		expect(screen.getAllByText("http://127.0.0.1:34117")).toHaveLength(2);
		expect(screen.getByText("Frontend URL")).toBeInTheDocument();
	});
});

describe("SettingsPage — edit a saved provider model (v1.8.5)", () => {
	it("opens the saved provider, lists its models with tags, and saves the edit", async () => {
		const user = userEvent.setup();
		mocks.fetchProviders.mockResolvedValue([
			{
				id: "p1",
				kind: "gemini",
				label: "Google",
				apiKeyStored: true,
				keyStatus: "ok",
				defaultModel: "gemini-2.0-flash",
				baseUrl: null,
				enabled: true,
			},
		]);
		renderSettingsPage();

		await user.click(
			await screen.findByRole("button", { name: "Edit Google" }),
		);
		expect(screen.getByText("Edit provider")).toBeInTheDocument();
		const modelInput = screen.getByPlaceholderText(/gemini-2.0-flash/);
		expect(modelInput).toHaveValue("gemini-2.0-flash");

		await user.click(screen.getByRole("button", { name: "Browse models" }));
		expect(mocks.fetchProviderModels).toHaveBeenCalledWith("p1");
		expect(
			await screen.findByText("2 models · 1 generate text"),
		).toBeInTheDocument();
		// The saved model's metadata is shown from the provider catalog.
		expect(screen.getByText("Text generation")).toBeInTheDocument();
		expect(screen.getByText("fast")).toBeInTheDocument();

		await user.clear(modelInput);
		await user.type(modelInput, "gemini-2.5-flash");
		await user.click(screen.getByRole("button", { name: "Save changes" }));
		expect(mocks.saveProvider).toHaveBeenCalledWith(
			expect.objectContaining({
				id: "p1",
				kind: "gemini",
				label: "Google",
				defaultModel: "gemini-2.5-flash",
			}),
		);
	});
});

describe("SettingsPage — OpenCode provider (v1.8.6)", () => {
	it("saves the Go endpoint, key, model and reasoning effort", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		await user.click(screen.getByRole("button", { name: "Add Provider" }));
		await user.click(screen.getByRole("button", { name: "OpenCode" }));

		// Plan defaults to Zen; switching to Go updates the endpoint + hint.
		await user.click(screen.getByRole("button", { name: "Go" }));
		expect(
			screen.getByText(/Subscription with monthly limits/i),
		).toBeInTheDocument();

		await user.type(screen.getByPlaceholderText("paste key…"), "oc_sk_test");
		await user.type(screen.getByPlaceholderText(/glm-5.3/), "glm-5.3");

		// Reasoning effort defaults to "Default"; choose High.
		await user.click(screen.getByRole("button", { name: "Reasoning effort" }));
		await user.click(screen.getByRole("button", { name: "High" }));

		await user.click(screen.getByRole("button", { name: "Save Provider" }));
		expect(mocks.saveProvider).toHaveBeenCalledWith(
			expect.objectContaining({
				kind: "opencode",
				apiKey: "oc_sk_test",
				baseUrl: "https://opencode.ai/inference/go",
				defaultModel: "glm-5.3",
				reasoningEffort: "high",
			}),
		);
	});
});

describe("SettingsPage — active provider row (v1.8.6)", () => {
	it("marks the engine's resolved active provider, not the first enabled row", async () => {
		mocks.fetchEngineStatus.mockResolvedValue({
			ready: true,
			version: "test",
			llm: {
				configured: true,
				providerKind: "opencode",
				mode: "intelligence",
				activeProviderId: "p2",
			},
			sources: { total: 0, enabled: 0 },
			articles: { total: 0 },
		});
		mocks.fetchProviders.mockResolvedValue([
			{
				id: "p1",
				kind: "gemini",
				label: "Google",
				apiKeyStored: true,
				keyStatus: "ok",
				defaultModel: "gemini-2.0-flash",
				baseUrl: null,
				reasoningEffort: null,
				enabled: true,
			},
			{
				id: "p2",
				kind: "opencode",
				label: "My DeepSeek",
				apiKeyStored: true,
				keyStatus: "ok",
				defaultModel: "deepseek-v4.1-flash",
				baseUrl: "https://opencode.ai/inference/go",
				reasoningEffort: null,
				enabled: true,
			},
		]);

		renderSettingsPage();

		const activeRow = (await screen.findByText("My DeepSeek")).closest(
			"div.flex",
		);
		expect(activeRow).not.toBeNull();
		expect(
			within(activeRow as HTMLElement).getByText("Active"),
		).toBeInTheDocument();
		// The first-enabled provider (p1) is the one offering Set active.
		expect(
			screen.getByRole("button", { name: "Set active" }),
		).toBeInTheDocument();
	});
});

describe("SettingsPage — navigation icons (v1.8.6)", () => {
	it("defaults to no icons and persists each page separately", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		const settingsSidebar = await screen.findByRole("group", {
			name: "Sidebar icons: Settings page",
		});
		const profileSidebar = screen.getByRole("group", {
			name: "Sidebar icons: Profile page",
		});
		const settingsContent = screen.getByRole("group", {
			name: "Content icons: Settings page",
		});
		const profileContent = screen.getByRole("group", {
			name: "Content icons: Profile page",
		});
		// Sidebar icons are opt-in; content icons stay visible by default.
		for (const group of [settingsSidebar, profileSidebar]) {
			expect(
				within(group).getByRole("button", { name: "None" }),
			).toHaveAttribute("aria-pressed", "true");
		}
		for (const group of [settingsContent, profileContent]) {
			expect(
				within(group).getByRole("button", { name: "Both" }),
			).toHaveAttribute("aria-pressed", "true");
		}

		await user.click(
			within(settingsSidebar).getByRole("button", { name: "Sub-titles" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.settingsNavIcons": "sub",
			}),
		);

		// Profile keeps its own separate sidebar setting.
		await user.click(
			within(profileSidebar).getByRole("button", { name: "Both" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.profileNavIcons": "both",
			}),
		);

		// Content icons are independent from the sidebar.
		await user.click(
			within(settingsContent).getByRole("button", { name: "Main titles" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.settingsContentIcons": "main",
			}),
		);
	});

	it("defaults content icons to visible and applies the chosen mode", async () => {
		const first = renderSettingsPage();
		await screen.findByRole("button", { name: "Expand General" });
		expect(
			first.container.querySelector("[data-content-icons]"),
		).toHaveAttribute("data-content-icons", "both");
		first.unmount();

		mocks.fetchSettings.mockResolvedValue({
			"ui.settingsContentIcons": "sub",
			"ui.settingsNavIcons": "both",
		});
		const second = renderSettingsPage();
		await screen.findByRole("button", { name: "Expand General" });
		await waitFor(() =>
			expect(
				second.container.querySelector("[data-content-icons]"),
			).toHaveAttribute("data-content-icons", "sub"),
		);
	});

	it("lets each page choose sidebar or action-button layout", async () => {
		const user = userEvent.setup();
		renderSettingsPage();

		const settingsGroup = await screen.findByRole("group", {
			name: "Section menu: Settings page",
		});
		expect(
			within(settingsGroup).getByRole("button", { name: "Auto" }),
		).toHaveAttribute("aria-pressed", "true");

		await user.click(
			within(settingsGroup).getByRole("button", { name: "Action buttons" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.settingsNavLayout": "buttons",
			}),
		);

		const profileGroup = screen.getByRole("group", {
			name: "Section menu: Profile page",
		});
		await user.click(
			within(profileGroup).getByRole("button", { name: "Sidebar" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.profileNavLayout": "sidebar",
			}),
		);
	});

	it("removes the rail when the page uses action buttons", async () => {
		mocks.fetchSettings.mockResolvedValue({
			"ui.settingsNavLayout": "buttons",
		});
		renderSettingsPage();
		const group = await screen.findByRole("group", {
			name: "Section menu: Settings page",
		});
		await waitFor(() =>
			expect(
				within(group).getByRole("button", { name: "Action buttons" }),
			).toHaveAttribute("aria-pressed", "true"),
		);
		expect(screen.queryByRole("button", { name: "Expand General" })).toBeNull();
		expect(
			screen.getAllByRole("button", { name: "General" }).length,
		).toBeGreaterThan(0);
	});

	it("defaults search to follow results and persists the jump mode", async () => {
		const user = userEvent.setup();
		renderSettingsPage();
		const group = await screen.findByRole("group", { name: "Section search" });
		expect(
			within(group).getByRole("button", { name: "Follow results" }),
		).toHaveAttribute("aria-pressed", "true");

		await user.click(
			within(group).getByRole("button", { name: "Jump to first match" }),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.sectionSearchMode": "jump",
			}),
		);
	});

	it("restores a dismissed section-menu tip", async () => {
		mocks.fetchSettings.mockResolvedValue({
			"ui.tipsDismissed": [CHIPS_TIP_ID],
		});
		const user = userEvent.setup();
		renderSettingsPage();
		await user.click(
			await screen.findByRole("button", {
				name: "Show section-menu tip again",
			}),
		);
		await waitFor(() =>
			expect(mocks.patchSettings).toHaveBeenCalledWith({
				"ui.tipsDismissed": [],
			}),
		);
	});

	it("keeps sub-sections collapsed until the title arrow is used", async () => {
		const user = userEvent.setup();
		renderSettingsPage();
		// The rail (lg) and chips (narrow) both render "General"; the arrow is
		// rail-only and confirms the page has mounted.
		await screen.findByRole("button", { name: "Expand General" });
		expect(screen.queryByRole("button", { name: "Appearance" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Expand General" }));
		expect(
			await screen.findByRole("button", { name: "Appearance" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Engine Status" }),
		).toBeInTheDocument();
	});
});
