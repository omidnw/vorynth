import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { DismissibleTip } from "@/components/ui/DismissibleTip";

/**
 * Category navigation primitives for the Settings / Profile pages.
 *
 * `CategoryRail` is the left sticky column (shown on `lg+`): each main title
 * can expand to its sub-sections, so "Intelligence" reveals Intelligence
 * Provider, Usage, Summary language, … and scrolls straight to the card.
 * `CategoryChips` is the narrow-screen variant (main titles only).
 *
 * Icons are opt-in per user preference (`ui.navIcons`, default "none"):
 * main-title icons, sub-title icons, both, or neither.
 */
export type CategoryIconMode = "none" | "main" | "sub" | "both";

/** Sidebar vs action-button menu, chosen per page (default: responsive). */
export type CategoryNavLayout = "auto" | "sidebar" | "buttons";

export function readCategoryNavLayout(value: unknown): CategoryNavLayout {
	return value === "sidebar" || value === "buttons" ? value : "auto";
}

export const DEFAULT_CATEGORY_ICON_MODE: CategoryIconMode = "none";

/** Read the stored icon mode, ignoring unknown values. */
export function readCategoryIconMode(value: unknown): CategoryIconMode {
	return value === "main" || value === "sub" || value === "both"
		? value
		: DEFAULT_CATEGORY_ICON_MODE;
}

export interface CategoryChildItem {
	id: string;
	label: string;
	icon?: string;
}

export interface CategoryItem {
	id: string;
	label: string;
	icon?: string;
	/** Sub-sections shown under the title when it is expanded. */
	children?: CategoryChildItem[];
}

export interface CategoryRailProps {
	items: CategoryItem[];
	activeId: string;
	onSelect: (id: string) => void;
	/** Scroll to one sub-section without changing the active category. */
	onSelectItem?: (id: string) => void;
	/** Category ids with zero visible sections under the current search query. */
	dimmedIds?: string[];
	/** Accessible name for the navigation region (defaults to the page's title). */
	ariaLabel?: string;
	/** Which navigation icons to render (default: none). */
	iconMode?: CategoryIconMode;
	/** Extra classes (e.g. responsive visibility `hidden lg:block`). */
	className?: string;
}

function itemClasses(active: boolean, dimmed: boolean): string {
	return cn(
		"inline-flex items-center gap-2 font-label text-label-md transition-colors",
		active
			? "bg-primary-container text-on-primary-container"
			: "text-on-surface-variant hover:bg-surface-container-high",
		dimmed && "opacity-40",
	);
}

export function CategoryRail({
	items,
	activeId,
	onSelect,
	onSelectItem,
	dimmedIds = [],
	ariaLabel = "Settings categories",
	iconMode = DEFAULT_CATEGORY_ICON_MODE,
	className,
}: CategoryRailProps) {
	const { t } = useTranslation();
	// Everything starts collapsed; expanding is the reader's choice. Selecting a
	// title only scrolls to its section and never opens the sub-list.
	const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
	const showMainIcons = iconMode === "main" || iconMode === "both";
	const showSubIcons = iconMode === "sub" || iconMode === "both";

	const toggle = (id: string) =>
		setExpanded((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});

	return (
		<nav
			aria-label={ariaLabel}
			className={cn(
				// Fixed width sized for the longest sub-label: expanding a group or
				// switching icon modes must never resize the rail.
				// 16px below the fixed app header (h-16), with room for the bottom edge.
				"sticky top-20 max-h-[calc(100vh-6rem)] w-72 shrink-0 self-start overflow-y-auto rounded border border-outline-variant bg-surface-container-low p-2",
				className,
			)}
		>
			<ul className="space-y-1">
				{items.map((item) => {
					const active = item.id === activeId;
					const dimmed = dimmedIds.includes(item.id);
					const open = expanded.has(item.id);
					const hasChildren = (item.children?.length ?? 0) > 0;
					return (
						<li key={item.id}>
							<div className="flex items-center gap-0.5">
								<button
									type="button"
									onClick={() => onSelect(item.id)}
									aria-current={active ? "page" : undefined}
									className={cn(
										itemClasses(active, dimmed),
										"min-w-0 flex-1 rounded px-3 py-2 text-start",
									)}
								>
									{showMainIcons && item.icon ? (
										<Icon name={item.icon} className="shrink-0 text-[18px]" />
									) : null}
									<span className="truncate">{item.label}</span>
								</button>
								{hasChildren ? (
									<button
										type="button"
										onClick={() => toggle(item.id)}
										aria-expanded={open}
										aria-controls={`${item.id}-sections`}
										aria-label={
											open
												? t("settings.navCollapse", { label: item.label })
												: t("settings.navExpand", { label: item.label })
										}
										className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-on-tertiary-container transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
									>
										<Icon
											name={open ? "expand_less" : "expand_more"}
											className="text-[18px]"
										/>
									</button>
								) : null}
							</div>
							{hasChildren ? (
								<Reveal
									open={open}
									enter="animate-fade-in"
									exit="animate-fade-out"
								>
									<ul
										id={`${item.id}-sections`}
										className="mb-1 ms-3 space-y-0.5 border-s border-outline-variant ps-1.5"
									>
										{item.children?.map((child) => (
											<li key={child.id}>
												<button
													type="button"
													onClick={() => onSelectItem?.(child.id)}
													className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start font-label text-label-sm text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
												>
													{showSubIcons && child.icon ? (
														<Icon
															name={child.icon}
															className="shrink-0 text-[15px]"
														/>
													) : null}
													<span className="truncate">{child.label}</span>
												</button>
											</li>
										))}
									</ul>
								</Reveal>
							) : null}
						</li>
					);
				})}
			</ul>
		</nav>
	);
}

/**
 * Narrow-screen / action-button variant — a horizontally scrollable row of
 * pills. Hovering (or focusing) a pill for three seconds reveals its
 * sub-sections in a panel beneath the row, so every section stays reachable
 * without switching to the rail. A short tip explains the gesture.
 */
const SUBMENU_DELAY_MS = 1500;
const SUBMENU_CLOSE_MS = 260;
/** Persisted in ui.tipsDismissed; Settings can restore it. */
export const CHIPS_TIP_ID = "settings-section-menu-tip";

export function CategoryChips({
	items,
	activeId,
	onSelect,
	onSelectItem,
	dimmedIds = [],
	ariaLabel = "Settings categories",
	iconMode = DEFAULT_CATEGORY_ICON_MODE,
	className,
}: CategoryRailProps) {
	const { t } = useTranslation();
	const showMainIcons = iconMode === "main" || iconMode === "both";
	const showSubIcons = iconMode === "sub" || iconMode === "both";
	const [openId, setOpenId] = useState<string | null>(null);
	const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	// Keep the last content mounted through the exit animation.
	const shownRef = useRef<CategoryItem | null>(null);
	const openItem = items.find((item) => item.id === openId) ?? null;
	if (openItem) shownRef.current = openItem;
	const shown = openItem ?? shownRef.current;

	const clearTimers = () => {
		if (openTimer.current) clearTimeout(openTimer.current);
		if (closeTimer.current) clearTimeout(closeTimer.current);
		openTimer.current = null;
		closeTimer.current = null;
	};

	useEffect(() => clearTimers, []);

	const scheduleOpen = (item: CategoryItem) => {
		clearTimers();
		if ((item.children?.length ?? 0) === 0) {
			// Moving onto a section with no sub-menu closes the open popover.
			if (openId) setOpenId(null);
			return;
		}
		// Once open, moving between sections swaps the popover content in place
		// immediately instead of waiting for the delay again.
		if (openId) {
			setOpenId(item.id);
			return;
		}
		openTimer.current = setTimeout(() => {
			setOpenId(item.id);
			openTimer.current = null;
		}, SUBMENU_DELAY_MS);
	};

	const scheduleClose = () => {
		clearTimers();
		closeTimer.current = setTimeout(() => {
			setOpenId(null);
			closeTimer.current = null;
		}, SUBMENU_CLOSE_MS);
	};

	return (
		<div
			className={cn("w-full", className)}
			onMouseEnter={() => {
				if (closeTimer.current) {
					clearTimeout(closeTimer.current);
					closeTimer.current = null;
				}
			}}
			onMouseLeave={scheduleClose}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget as Node)) {
					setOpenId(null);
					clearTimers();
				}
			}}
		>
			<div className="relative">
				<nav
					aria-label={ariaLabel}
					className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
				>
					{items.map((item) => {
						const active = item.id === activeId;
						const dimmed = dimmedIds.includes(item.id);
						const hasChildren = (item.children?.length ?? 0) > 0;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => {
									setOpenId(null);
									onSelect(item.id);
								}}
								onMouseEnter={() => scheduleOpen(item)}
								onFocus={() => scheduleOpen(item)}
								aria-current={active ? "page" : undefined}
								aria-expanded={hasChildren ? openId === item.id : undefined}
								className={cn(
									itemClasses(active, dimmed),
									"shrink-0 rounded-full border px-3 py-1.5",
									active ? "border-primary" : "border-outline-variant",
								)}
							>
								{showMainIcons && item.icon ? (
									<Icon name={item.icon} className="text-[16px]" />
								) : null}
								{item.label}
							</button>
						);
					})}
				</nav>

				<Reveal
					open={Boolean(openItem)}
					enter="animate-scale-in"
					exit="animate-scale-out"
				>
					{shown?.children?.length ? (
						<div className="absolute inset-x-0 top-full z-30 mt-3 rounded-xl border border-outline-variant bg-surface-container-lowest shadow-2xl ring-1 ring-primary/10">
							<span
								aria-hidden
								className="absolute -top-1.5 start-6 h-3 w-3 rotate-45 border-s border-t border-outline-variant bg-surface-container-lowest"
							/>
							<div className="flex items-center gap-2 rounded-t-xl border-b border-outline-variant/70 bg-surface-container-low px-3 py-2">
								<Icon name="segment" className="text-[16px] text-primary" />
								<span className="min-w-0 flex-1 truncate font-label text-label-sm uppercase tracking-wider text-on-surface">
									{shown.label}
								</span>
								<span className="font-mono text-[10px] text-on-tertiary-container">
									{shown.children.length}
								</span>
							</div>
							<ul className="max-h-72 overflow-y-auto p-1.5">
								{shown.children.map((child) => (
									<li key={child.id}>
										<button
											type="button"
											onClick={() => {
												onSelectItem?.(child.id);
												setOpenId(null);
											}}
											className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start font-body text-body-sm text-on-surface transition-colors hover:bg-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
										>
											{showSubIcons && child.icon ? (
												<Icon
													name={child.icon}
													className="shrink-0 text-[16px] text-secondary"
												/>
											) : (
												<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-outline" />
											)}
											<span className="min-w-0 flex-1 truncate">
												{child.label}
											</span>
										</button>
									</li>
								))}
							</ul>
						</div>
					) : null}
				</Reveal>
			</div>

			<DismissibleTip id={CHIPS_TIP_ID} icon="info" compact className="mt-1">
				{t("settings.chipsTip")}
			</DismissibleTip>
		</div>
	);
}
