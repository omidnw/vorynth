import { apiFetch } from "@/lib/api/config";
import type {
	LlmModelCatalog,
	LlmProviderConfig,
	LlmProviderKind,
	LlmProviderUsage,
} from "@vorynth/types";

export type ProviderKeyStatus = "ok" | "missing" | "undecryptable";

export interface ProviderRow {
	id: string;
	kind: LlmProviderKind;
	label: string;
	apiKeyStored: boolean;
	/** Health of the stored key: decryptable, never set, or unreadable (lost salt). */
	keyStatus: ProviderKeyStatus;
	defaultModel: string | null;
	baseUrl: string | null;
	/** v1.8.6 — reasoning effort; null = provider default. */
	reasoningEffort: string | null;
	enabled: boolean;
}

export async function fetchProviders(): Promise<ProviderRow[]> {
	return apiFetch<ProviderRow[]>("/llm/providers");
}

export async function saveProvider(input: {
	id?: string;
	kind: LlmProviderKind;
	label: string;
	apiKey?: string;
	defaultModel?: string;
	baseUrl?: string;
	reasoningEffort?: string | null;
	enabled?: boolean;
}): Promise<ProviderRow> {
	return apiFetch<ProviderRow>("/llm/providers", {
		method: "POST",
		body: JSON.stringify(input),
	});
}

/** Live model catalog for a saved provider (v1.8.5, explicit click). */
export async function fetchProviderModels(
	id: string,
): Promise<LlmModelCatalog> {
	return apiFetch<LlmModelCatalog>(
		`/llm/providers/${encodeURIComponent(id)}/models`,
	);
}

export async function deleteProvider(id: string): Promise<void> {
	await apiFetch(`/llm/providers/${id}`, { method: "DELETE" });
}

export async function verifyProvider(): Promise<{
	ok: boolean;
	providerKind: string;
}> {
	return apiFetch<{ ok: boolean; providerKind: string }>("/llm/verify", {
		method: "POST",
		body: JSON.stringify({}),
	});
}

/** v1.8.6 — test one saved provider without switching the active one. */
export async function verifyProviderById(
	id: string,
): Promise<{ ok: boolean; kind: LlmProviderKind }> {
	return apiFetch<{ ok: boolean; kind: LlmProviderKind }>(
		`/llm/providers/${encodeURIComponent(id)}/verify`,
		{ method: "POST", body: JSON.stringify({}) },
	);
}

/** v1.8.6 — OpenCode Go allowance meters for one saved provider. */
export async function fetchProviderUsage(
	id: string,
): Promise<LlmProviderUsage> {
	return apiFetch<LlmProviderUsage>(
		`/llm/providers/${encodeURIComponent(id)}/usage`,
	);
}

// ── Status ───────────────────────────────────────────────────────────────────

export interface LlmStatus {
	configured: boolean;
	providerKind: string | null;
	/** v1.8.6 — the provider row the engine actually resolves as active. */
	activeProviderId: string | null;
	/** Live rate-limiter state from the engine (VORYNTH_LLM_RPM / SPACING_MS drive it). */
	rateLimit: { capacity: number; inFlight: number; spacingMs: number };
	/** Why the LLM isn't usable, when not configured. */
	unavailableReason?:
		"not-configured" | "key-missing" | "key-undecryptable" | null;
}

export async function fetchStatus(): Promise<LlmStatus> {
	return apiFetch<LlmStatus>("/llm/status");
}

// ── Mode ──────────────────────────────────────────────────────────────────────

export async function fetchMode(): Promise<{ mode: "intelligence" | "news" }> {
	return apiFetch<{ mode: "intelligence" | "news" }>("/llm/mode");
}

export async function setMode(
	mode: "intelligence" | "news",
): Promise<{ mode: "intelligence" | "news" }> {
	return apiFetch<{ mode: "intelligence" | "news" }>("/llm/mode", {
		method: "POST",
		body: JSON.stringify({ mode }),
	});
}

// ── Active provider ───────────────────────────────────────────────────────────

export async function activateProvider(
	id: string,
): Promise<{ activeProviderId: string }> {
	return apiFetch<{ activeProviderId: string }>(
		`/llm/providers/${encodeURIComponent(id)}/activate`,
		{ method: "POST" },
	);
}

export type { LlmProviderConfig };
