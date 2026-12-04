import { useMemo } from "react";
import { useTranslation } from "@/i18n";
import type { PluginInfo, SourceType } from "@vorynth/types";
import { Select } from "@/components/ui/Select";
import { CORE_RENDERER_METAS } from "@/features/reader/renderers/registry";

/**
 * Story Renderer picker (v1.8.3) — the source form's "Story renderer" select.
 *
 * Options: "Auto (by type)" (the default — the reader picks per source type),
 * the core renderers applicable to the chosen source type, and every plugin
 * that declares a Story Renderer contribution in its manifest (name + optional
 * sourceTypes filter). Plugin renderers are assigned by plugin id; the reader
 * resolves `sources.storyRenderer = <pluginId>` to the plugin's `StoryRenderer`
 * export.
 */
export function StoryRendererPicker({
	value,
	onChange,
	sourceType,
	plugins,
	ariaLabel,
}: {
	value: string;
	onChange: (v: string) => void;
	sourceType: SourceType;
	plugins: PluginInfo[] | undefined;
	ariaLabel: string;
}) {
	const { t } = useTranslation();

	const options = useMemo(() => {
		const core = CORE_RENDERER_METAS.filter(
			(m) => !m.sourceTypes || m.sourceTypes.includes(sourceType),
		).map((m) => ({
			value: m.id,
			label: t(`source.rendererName.${m.id}`, { defaultValue: m.name }),
		}));
		const plugin = (plugins ?? [])
			.filter((p) => p.renderer || (p.contributions ?? []).includes("renderer"))
			.filter((p) => {
				const types = p.renderer?.sourceTypes;
				return !types || types.length === 0 || types.includes(sourceType);
			})
			.map((p) => ({
				value: p.id,
				label: p.renderer?.name ?? p.name,
			}));
		return [
			{ value: "auto", label: t("source.rendererAuto") },
			...core,
			...plugin,
		];
	}, [sourceType, plugins, t]);

	return (
		<Select
			value={value}
			onChange={onChange}
			aria-label={ariaLabel}
			options={options}
		/>
	);
}
