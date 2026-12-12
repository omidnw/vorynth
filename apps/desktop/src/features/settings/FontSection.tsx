import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { availableFonts } from "@/plugins/asset-registry.js";
import { BUNDLED_LANGUAGES } from "@/i18n/locales.js";
import {
	FONT_SCALE_MAX,
	FONT_SCALE_MIN,
	FONT_SCALE_STEP,
	FONT_VIEWPORTS,
	importCustomFont,
	pxToScale,
	scaleToPx,
	useFontStore,
	type FontViewport,
} from "./font-store.js";

/**
 * Font customization (v1.8.0, global + advanced v1.8.6) — Settings → Appearance.
 *
 * Global family/size apply everywhere. Advanced mode exposes per-viewport text
 * sizes and per-language font families; each override leaves the global value
 * until it is reset back to it. Sizes are shown and editable in pixels.
 */

const VIEWPORT_LABEL_KEYS: Record<FontViewport, string> = {
	compact: "settings.fontSizeCompact",
	tablet: "settings.fontSizeTablet",
	desktop: "settings.fontSizeDesktop",
	large: "settings.fontSizeLarge",
};

const GLOBAL_FAMILY = "__global__";
const DEFAULT_FAMILY = "__default__";

export function FontSection() {
	const { t, i18n } = useTranslation();
	const family = useFontStore((s) => s.family);
	const languageFamilies = useFontStore((s) => s.languageFamilies);
	const globalScale = useFontStore((s) => s.globalScale);
	const viewportScales = useFontStore((s) => s.viewportScales);
	const setFamily = useFontStore((s) => s.setFamily);
	const setLanguageFamily = useFontStore((s) => s.setLanguageFamily);
	const setGlobalScale = useFontStore((s) => s.setGlobalScale);
	const setViewportScale = useFontStore((s) => s.setViewportScale);
	const reset = useFontStore((s) => s.reset);
	const fileInput = useRef<HTMLInputElement>(null);
	const [error, setError] = useState<string | null>(null);
	const [sizeAdvanced, setSizeAdvanced] = useState(false);
	const [fontAdvanced, setFontAdvanced] = useState(false);

	const fonts = availableFonts();
	const familyOptions = [
		// The bundled default stays in the list (the catalog already labels it
		// "Default (Geist)") even after choosing another family.
		{ value: DEFAULT_FAMILY, label: t("settings.fontDefault") },
		...fonts.map((f) => ({ value: f.family, label: f.family })),
	];
	const languageOptions = [
		{ value: GLOBAL_FAMILY, label: t("settings.fontUseGlobal") },
		...fonts.map((f) => ({ value: f.family, label: f.family })),
	];
	// Bundled UI languages plus the active imported locale, if any.
	const currentLanguage = i18n.language?.split("-")[0] ?? "en";
	const languageRows = useMemo(() => {
		const rows = BUNDLED_LANGUAGES.map(({ code, name, label }) => ({
			code,
			name,
			label,
		}));
		if (!rows.some((row) => row.code === currentLanguage)) {
			rows.push({
				code: currentLanguage,
				name: currentLanguage,
				label: currentLanguage,
			});
		}
		return rows;
	}, [currentLanguage]);

	const onImport = async (file: File | undefined) => {
		if (!file) return;
		setError(null);
		try {
			const name = await importCustomFont(file);
			setFamily(name);
		} catch {
			setError(t("settings.fontImportFailed"));
		} finally {
			if (fileInput.current) fileInput.current.value = "";
		}
	};

	return (
		<div className="space-y-5 border-t border-outline-variant pt-4">
			<div>
				<p className="font-label text-label-sm uppercase tracking-widest text-on-surface-variant">
					{t("settings.fontFamily")}
				</p>
				<Select
					aria-label={t("settings.fontFamily")}
					value={family ?? DEFAULT_FAMILY}
					options={familyOptions}
					searchable
					searchPlaceholder={t("settings.fontSearch")}
					onChange={(v) => setFamily(v === DEFAULT_FAMILY ? null : v)}
					className="mt-1 max-w-sm"
				/>
				<p className="mt-1 font-body text-body-sm text-on-surface-variant">
					{t("settings.fontFamilyTip")}
				</p>
				<div className="mt-3">
					<Toggle
						icon="tune"
						label={t("settings.fontAdvanced")}
						hint={t("settings.fontAdvancedHint")}
						checked={fontAdvanced}
						onChange={setFontAdvanced}
					/>
				</div>
				{fontAdvanced ? (
					<div className="mt-3 space-y-2 rounded border border-outline-variant p-3">
						<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
							{t("settings.fontLanguageOverrides")}
						</p>
						{languageRows.map((language) => (
							<div
								key={language.code}
								className="flex flex-col gap-1.5 border-t border-outline-variant/60 py-2 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
							>
								<span className="min-w-0 font-body text-body-sm text-on-surface">
									{language.label}
								</span>
								<Select
									aria-label={`${t("settings.fontLanguageOverrides")}: ${language.name}`}
									value={languageFamilies[language.code] ?? GLOBAL_FAMILY}
									options={languageOptions}
									searchable
									searchPlaceholder={t("settings.fontSearch")}
									onChange={(v) =>
										setLanguageFamily(
											language.code,
											v === GLOBAL_FAMILY ? null : v,
										)
									}
									className="w-full sm:max-w-64"
								/>
							</div>
						))}
					</div>
				) : null}
			</div>

			<div>
				<div className="flex flex-wrap items-baseline justify-between gap-2">
					<p className="font-label text-label-sm uppercase tracking-widest text-on-surface-variant">
						{t("settings.fontSize")}
					</p>
					<span className="font-mono text-mono-technical text-on-tertiary-container">
						{t("settings.fontPx", { px: scaleToPx(globalScale) })}
					</span>
				</div>
				<p className="mt-1 font-body text-body-sm text-on-surface-variant">
					{t("settings.fontSizeHint")}
				</p>

				<div className="mt-3 rounded border border-outline-variant p-3">
					<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
						{t("settings.fontSizeGlobal")}
					</p>
					<div className="mt-2 flex flex-wrap items-center gap-3">
						<input
							id="vorynth-font-scale-global"
							type="range"
							min={FONT_SCALE_MIN}
							max={FONT_SCALE_MAX}
							step={FONT_SCALE_STEP}
							value={globalScale}
							onChange={(e) => setGlobalScale(Number(e.target.value))}
							aria-label={t("settings.fontSizeGlobal")}
							aria-valuetext={`${Math.round(globalScale * 100)}%`}
							className="min-w-40 flex-1 accent-primary"
						/>
						<label className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant">
							<input
								type="number"
								min={scaleToPx(FONT_SCALE_MIN)}
								max={scaleToPx(FONT_SCALE_MAX)}
								step={0.1}
								value={scaleToPx(globalScale)}
								onChange={(e) => {
									const px = Number(e.target.value);
									if (e.target.value !== "" && Number.isFinite(px)) {
										setGlobalScale(pxToScale(px));
									}
								}}
								aria-label={t("settings.fontPxInput")}
								className="h-8 w-20 rounded border border-outline-variant bg-transparent px-2 text-end font-mono text-mono-technical text-on-surface outline-none focus:border-secondary"
							/>
							px
						</label>
					</div>
				</div>

				<div className="mt-3">
					<Toggle
						icon="tune"
						label={t("settings.fontSizeAdvanced")}
						hint={t("settings.fontSizeAdvancedHint")}
						checked={sizeAdvanced}
						onChange={setSizeAdvanced}
					/>
				</div>
				{sizeAdvanced ? (
					<div className="mt-3 grid gap-3 sm:grid-cols-2">
						{FONT_VIEWPORTS.map((viewport) => {
							const label = t(VIEWPORT_LABEL_KEYS[viewport]);
							const override = viewportScales[viewport];
							const effective = override ?? globalScale;
							return (
								<div
									key={viewport}
									className="rounded border border-outline-variant p-3"
								>
									<div className="flex flex-wrap items-baseline justify-between gap-2">
										<div className="min-w-0">
											<p className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
												{label}
											</p>
											<p className="font-body text-body-sm text-on-tertiary-container">
												{override === undefined
													? t("settings.fontFollowingGlobal")
													: t("settings.fontCustom")}
												{" · "}
												{t("settings.fontPx", {
													px: scaleToPx(effective),
												})}
											</p>
										</div>
										{override !== undefined ? (
											<Button
												variant="ghost"
												size="sm"
												onClick={() => setViewportScale(viewport, null)}
											>
												{t("settings.fontUseGlobal")}
											</Button>
										) : null}
									</div>
									<div className="mt-2 flex flex-wrap items-center gap-3">
										<input
											type="range"
											min={FONT_SCALE_MIN}
											max={FONT_SCALE_MAX}
											step={FONT_SCALE_STEP}
											value={effective}
											onChange={(e) =>
												setViewportScale(viewport, Number(e.target.value))
											}
											aria-label={label}
											aria-valuetext={`${Math.round(effective * 100)}%`}
											className="min-w-32 flex-1 accent-primary"
										/>
										<label className="flex items-center gap-1 font-body text-body-sm text-on-surface-variant">
											<input
												type="number"
												min={scaleToPx(FONT_SCALE_MIN)}
												max={scaleToPx(FONT_SCALE_MAX)}
												step={0.1}
												value={scaleToPx(effective)}
												onChange={(e) => {
													const px = Number(e.target.value);
													if (e.target.value !== "" && Number.isFinite(px)) {
														setViewportScale(viewport, pxToScale(px));
													}
												}}
												aria-label={`${label}: ${t("settings.fontPxInput")}`}
												className="h-8 w-20 rounded border border-outline-variant bg-transparent px-2 text-end font-mono text-mono-technical text-on-surface outline-none focus:border-secondary"
											/>
											px
										</label>
									</div>
								</div>
							);
						})}
					</div>
				) : null}
			</div>

			<div className="flex flex-wrap items-end gap-3">
				<div className="flex flex-wrap gap-2">
					<Button
						variant="secondary"
						size="sm"
						icon="file_upload"
						onClick={() => fileInput.current?.click()}
					>
						{t("settings.fontImport")}
					</Button>
					<Button variant="ghost" size="sm" icon="restart_alt" onClick={reset}>
						{t("settings.fontReset")}
					</Button>
				</div>
				<input
					ref={fileInput}
					type="file"
					accept=".woff2,font/woff2"
					className="hidden"
					onChange={(e) => void onImport(e.target.files?.[0])}
				/>
			</div>
			{error ? (
				<p className="font-body text-body-sm text-error">{error}</p>
			) : null}
		</div>
	);
}
