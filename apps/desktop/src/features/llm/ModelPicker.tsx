import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { fetchProviderModels } from "@/features/llm/llm-api.js";
import type { LlmModelCatalog, LlmModelInfo } from "@vorynth/types";

/**
 * Model picker (v1.8.5).
 *
 * The model id stays editable by hand (providers add models faster than any
 * UI), but for a saved provider the engine can fetch the provider's own model
 * catalog: name, whether it generates text, context/output limits and tags.
 * Fetching is an explicit click; nothing is requested while typing.
 */
export function ModelPicker({
	providerId,
	value,
	onChange,
	hint,
	error,
	onSelectModel,
}: {
	/** Saved provider id — the model list needs it. Absent while adding. */
	providerId?: string;
	value: string;
	onChange: (value: string) => void;
	hint?: string;
	error?: string | null;
	/**
	 * v1.8.6 — reports the selected model's catalog metadata (or null when the
	 * id isn't in a fetched catalog) so the form can offer exactly the
	 * reasoning efforts the model advertises.
	 */
	onSelectModel?: (model: LlmModelInfo | null) => void;
}) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const catalog = useMutation({
		mutationFn: (id: string) => fetchProviderModels(id),
		onSuccess: () => setOpen(true),
	});
	const data: LlmModelCatalog | null = catalog.data ?? null;
	const selected = useMemo(
		() => data?.models.find((model) => model.id === value) ?? null,
		[data, value],
	);
	useEffect(() => {
		onSelectModel?.(selected);
	}, [selected, onSelectModel]);
	const textCount =
		data?.models.filter((model) => model.textGeneration).length ?? 0;

	const canBrowse = Boolean(providerId);
	const browse = () => {
		if (!providerId) return;
		if (data) setOpen((current) => !current);
		else catalog.mutate(providerId);
	};

	return (
		<div className="space-y-1.5">
			{/*
			 * The typed id is the primary control (providers ship new ids faster
			 * than any list), so it gets the full width on narrow cards. Browse
			 * sits beside it only when there is room for both.
			 */}
			<div className="flex flex-col gap-2 sm:flex-row sm:items-end">
				<div className="min-w-0 flex-1">
					<Input
						value={value}
						onChange={(event) => onChange(event.target.value)}
						placeholder={hint ? `e.g. ${hint}` : undefined}
						aria-label={t("provider.model")}
						aria-invalid={Boolean(error)}
						icon="smart_toy"
					/>
				</div>
				<Button
					variant="secondary"
					size="sm"
					icon={open ? "expand_less" : "list"}
					onClick={browse}
					disabled={!canBrowse || catalog.isPending}
					className="shrink-0"
					title={
						canBrowse
							? t("provider.browseModelsHint")
							: t("provider.browseModelsSaveFirst")
					}
				>
					{catalog.isPending
						? t("provider.loadingModels")
						: open
							? t("provider.hideModels")
							: t("provider.browseModels")}
				</Button>
			</div>
			{hint ? (
				<p className="font-body text-body-sm text-on-tertiary-container">
					{t("provider.modelHintLabel")} {hint}
				</p>
			) : null}
			{error ? (
				<p className="font-body text-body-sm text-error">{error}</p>
			) : null}

			{catalog.isError ? (
				<p className="flex items-start gap-1.5 font-body text-body-sm text-error">
					<Icon name="cloud_off" className="mt-0.5 shrink-0 text-[14px]" />
					{t("provider.modelsUnavailable")}
				</p>
			) : null}

			{open && data ? (
				<div className="space-y-2 rounded border border-outline-variant bg-surface-container-lowest p-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
							{t("provider.modelCatalog", {
								count: data.models.length,
								text: textCount,
							})}
						</p>
						<Button
							variant="ghost"
							size="sm"
							icon="refresh"
							onClick={() => {
								if (providerId) catalog.mutate(providerId);
							}}
							disabled={catalog.isPending}
						>
							{t("provider.refreshModels")}
						</Button>
					</div>
					{data.source === "fallback" ? (
						<p className="flex items-start gap-1.5 font-body text-body-sm text-on-tertiary-container">
							<Icon name="info" className="mt-0.5 shrink-0 text-[14px]" />
							{t("provider.modelsFallback")}
						</p>
					) : null}
					<Select
						searchable
						value={data.models.some((model) => model.id === value) ? value : ""}
						onChange={onChange}
						aria-label={t("provider.pickModel")}
						placeholder={t("provider.pickModel")}
						searchPlaceholder={t("provider.modelSearch")}
						noResultsLabel={t("provider.modelSearchEmpty")}
						options={data.models.map((model) => ({
							value: model.id,
							label: `${model.id}${model.tags.length > 0 ? ` · ${model.tags.join(", ")}` : ""}${model.textGeneration ? "" : ` · ${t("provider.noTextGeneration")}`}`,
						}))}
					/>
					{selected ? (
						<ModelMeta model={selected} />
					) : (
						<p className="font-body text-body-sm text-on-surface-variant">
							{t("provider.pickModelHint")}
						</p>
					)}
				</div>
			) : null}
		</div>
	);
}

function ModelMeta({ model }: { model: LlmModelCatalog["models"][number] }) {
	const { t } = useTranslation();
	return (
		<div className="rounded bg-surface-container-high p-2.5">
			<div className="flex flex-wrap items-center gap-1.5">
				<span
					className={
						model.textGeneration
							? "rounded bg-primary-container px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-primary-container"
							: "rounded bg-error/15 px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-error"
					}
				>
					{model.textGeneration
						? t("provider.textGenerationYes")
						: t("provider.textGenerationNo")}
				</span>
				{model.tags.map((tag) => (
					<span
						key={tag}
						className="rounded bg-surface-container-lowest px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-on-surface-variant"
					>
						{tag}
					</span>
				))}
				{model.deprecated ? (
					<span className="rounded bg-warning/15 px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-warning">
						{t("provider.deprecatedModel")}
					</span>
				) : null}
			</div>
			{model.description ? (
				<p className="mt-1.5 font-body text-body-sm text-on-surface-variant">
					{model.description}
				</p>
			) : null}
			{model.contextWindow || model.maxOutputTokens ? (
				<p className="mt-1 font-mono text-[11px] text-on-tertiary-container">
					{model.contextWindow
						? t("provider.contextWindow", {
								tokens: model.contextWindow.toLocaleString(),
							})
						: ""}
					{model.contextWindow && model.maxOutputTokens ? " · " : ""}
					{model.maxOutputTokens
						? t("provider.maxOutput", {
								tokens: model.maxOutputTokens.toLocaleString(),
							})
						: ""}
				</p>
			) : null}
		</div>
	);
}
