import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { Select } from "@/components/ui/Select";
import {
	collectGameFilterOptions,
	countActiveGameFilters,
	EMPTY_GAME_FILTERS,
	type GameFilterState,
	type GamePlatform,
} from "@/features/gaming/game-filters.js";
import type { GamingGameMeta } from "@vorynth/types";

/**
 * Steam-metadata filters for any game list (v1.8.5).
 *
 * Collapsed by default so a list stays a list; expanding reveals only the
 * filters that actually have values in the current set. Everything is derived
 * from cached Steam details — type, release window, developer, publisher,
 * genre, feature, platform, price and language.
 */
export function GameFilters({
	metas,
	value,
	onChange,
	onClear,
	extraActive = 0,
	disabled = false,
}: {
	metas: Array<GamingGameMeta | null | undefined>;
	value: GameFilterState;
	onChange: (value: GameFilterState) => void;
	/** Clear every filter, including ones outside this metadata object. */
	onClear?: () => void;
	/** Non-metadata filters that count toward the active badge. */
	extraActive?: number;
	disabled?: boolean;
}) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const options = useMemo(() => collectGameFilterOptions(metas), [metas]);
	const active = countActiveGameFilters(value) + extraActive;
	const missing = metas.filter((meta) => !meta).length;
	const hasRelease = metas.some((meta) => Boolean(meta?.releaseDate));
	const set = <K extends keyof GameFilterState>(
		key: K,
		next: GameFilterState[K],
	) => onChange({ ...value, [key]: next });

	const any = { value: "", label: t("gaming.filterAll") };

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center gap-2">
				<Button
					variant={active > 0 ? "secondary" : "ghost"}
					size="sm"
					icon={open ? "filter_alt_off" : "filter_alt"}
					aria-expanded={open}
					aria-controls="game-filters-panel"
					onClick={() => setOpen((current) => !current)}
					disabled={disabled}
				>
					{t("gaming.filtersTitle")}
					{active > 0 ? (
						<span className="rounded bg-primary-container px-1.5 py-0.5 font-mono text-[10px] text-on-primary-container">
							{t("gaming.filtersActive", { count: active })}
						</span>
					) : null}
				</Button>
				{active > 0 ? (
					<button
						type="button"
						onClick={() => (onClear ? onClear() : onChange(EMPTY_GAME_FILTERS))}
						className="font-label text-label-sm text-primary underline"
					>
						{t("gaming.filtersClear")}
					</button>
				) : null}
				{active > 0 && missing > 0 ? (
					<span className="font-body text-body-sm text-on-tertiary-container">
						{t("gaming.filtersMissingMeta", { count: missing })}
					</span>
				) : null}
			</div>

			<Reveal open={open} enter="animate-fade-in" exit="animate-fade-out">
				<div
					id="game-filters-panel"
					className="grid gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-3 sm:grid-cols-2 lg:grid-cols-3"
				>
					{options.types.length > 1 ? (
						<Field label={t("gaming.detailsType")}>
							<Select
								value={value.type}
								onChange={(next) => set("type", next)}
								aria-label={t("gaming.detailsType")}
								options={[
									any,
									...options.types.map((type) => ({
										value: type,
										label: type.charAt(0).toUpperCase() + type.slice(1),
									})),
								]}
							/>
						</Field>
					) : null}

					{options.genres.length > 0 ? (
						<Field label={t("gaming.detailsGenres")}>
							<Select
								searchable
								value={value.genre}
								onChange={(next) => set("genre", next)}
								aria-label={t("gaming.detailsGenres")}
								searchPlaceholder={t("gaming.filtersSearch")}
								options={[
									any,
									...options.genres.map((genre) => ({
										value: genre,
										label: genre,
									})),
								]}
							/>
						</Field>
					) : null}

					{options.features.length > 0 ? (
						<Field label={t("gaming.detailsCategories")}>
							<Select
								searchable
								value={value.feature}
								onChange={(next) => set("feature", next)}
								aria-label={t("gaming.detailsCategories")}
								searchPlaceholder={t("gaming.filtersSearch")}
								options={[
									any,
									...options.features.map((feature) => ({
										value: feature,
										label: feature,
									})),
								]}
							/>
						</Field>
					) : null}

					{options.developers.length > 0 ? (
						<Field label={t("gaming.detailsDevelopers")}>
							<Select
								searchable
								value={value.developer}
								onChange={(next) => set("developer", next)}
								aria-label={t("gaming.detailsDevelopers")}
								searchPlaceholder={t("gaming.filtersSearch")}
								options={[
									any,
									...options.developers.map((name) => ({
										value: name,
										label: name,
									})),
								]}
							/>
						</Field>
					) : null}

					{options.publishers.length > 0 ? (
						<Field label={t("gaming.detailsPublishers")}>
							<Select
								searchable
								value={value.publisher}
								onChange={(next) => set("publisher", next)}
								aria-label={t("gaming.detailsPublishers")}
								searchPlaceholder={t("gaming.filtersSearch")}
								options={[
									any,
									...options.publishers.map((name) => ({
										value: name,
										label: name,
									})),
								]}
							/>
						</Field>
					) : null}

					{options.platforms.length > 0 ? (
						<Field label={t("gaming.detailsPlatforms")}>
							<Select
								value={value.platform}
								onChange={(next) => set("platform", next as GamePlatform | "")}
								aria-label={t("gaming.detailsPlatforms")}
								options={[
									any,
									...options.platforms.map((platform) => ({
										value: platform,
										label:
											platform === "windows"
												? t("gaming.platformWindows")
												: platform === "mac"
													? t("gaming.platformMac")
													: t("gaming.platformLinux"),
									})),
								]}
							/>
						</Field>
					) : null}

					{options.prices.length > 0 ? (
						<Field label={t("gaming.detailsPrice")}>
							<Select
								value={value.price}
								onChange={(next) =>
									set("price", next as GameFilterState["price"])
								}
								aria-label={t("gaming.detailsPrice")}
								options={[
									any,
									{ value: "free", label: t("gaming.filtersFree") },
									{ value: "paid", label: t("gaming.filtersPaid") },
								]}
							/>
						</Field>
					) : null}

					{options.languages.length > 0 ? (
						<Field label={t("gaming.detailsLanguages")}>
							<Select
								searchable
								value={value.language}
								onChange={(next) => set("language", next)}
								aria-label={t("gaming.detailsLanguages")}
								searchPlaceholder={t("gaming.filtersSearch")}
								options={[
									any,
									...options.languages.map((language) => ({
										value: language,
										label: language,
									})),
								]}
							/>
						</Field>
					) : null}

					{hasRelease ? (
						<Field label={t("gaming.detailsReleased")}>
							<Select
								value={value.release}
								onChange={(next) =>
									set("release", next as GameFilterState["release"])
								}
								aria-label={t("gaming.detailsReleased")}
								options={[
									any,
									{ value: "2y", label: t("gaming.filtersRelease2y") },
									{ value: "5y", label: t("gaming.filtersRelease5y") },
									{ value: "10y", label: t("gaming.filtersRelease10y") },
								]}
							/>
						</Field>
					) : null}
				</div>
			</Reveal>
		</div>
	);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="min-w-0">
			<p className="mb-1 font-label text-label-sm uppercase tracking-wider text-on-tertiary-container">
				{label}
			</p>
			{children}
		</div>
	);
}
