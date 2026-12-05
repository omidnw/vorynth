import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/ui/Reveal";

/**
 * Gaming overflow menu (v1.8.4) — the single entry point to the dedicated
 * Gaming history. Kept small and explicit: no automatic actions, no second
 * setup flow.
 */
export function GamingOverflowMenu() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		const onPointerDown = (event: MouseEvent) => {
			if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpen(false);
		};
		document.addEventListener("mousedown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("mousedown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [open]);

	return (
		<div className="relative" ref={rootRef}>
			<button
				type="button"
				onClick={() => setOpen((value) => !value)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label={t("gaming.moreActions")}
				className="inline-flex h-8 w-8 items-center justify-center rounded border border-outline-variant text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
			>
				<Icon name="more_vert" className="text-[18px]" />
			</button>
			<Reveal open={open} enter="animate-scale-in" exit="animate-scale-out">
				<div
					role="menu"
					className="absolute end-0 top-full z-30 mt-1 w-60 rounded-lg border border-outline-variant bg-surface p-1.5 shadow-xl"
				>
					<button
						type="button"
						role="menuitem"
						onClick={() => {
							setOpen(false);
							navigate("/gaming/history");
						}}
						className="flex w-full items-start gap-3 rounded-md p-3 text-start transition-colors hover:bg-surface-container-high"
					>
						<span className="mt-0.5 flex-none text-on-surface-variant">
							<Icon name="history" className="text-[18px]" />
						</span>
						<span className="min-w-0 flex-1">
							<span className="block font-label text-label-md text-on-surface">
								{t("gaming.historyMenu")}
							</span>
							<span className="block font-body text-body-sm text-on-surface-variant">
								{t("gaming.historyMenuHint")}
							</span>
						</span>
					</button>
					<button
						type="button"
						role="menuitem"
						onClick={() => {
							setOpen(false);
							navigate("/gaming/images");
						}}
						className="flex w-full items-start gap-3 rounded-md p-3 text-start transition-colors hover:bg-surface-container-high"
					>
						<span className="mt-0.5 flex-none text-on-surface-variant">
							<Icon name="photo_library" className="text-[18px]" />
						</span>
						<span className="min-w-0 flex-1">
							<span className="block font-label text-label-md text-on-surface">
								{t("gaming.imagesMenu")}
							</span>
							<span className="block font-body text-body-sm text-on-surface-variant">
								{t("gaming.imagesMenuHint")}
							</span>
						</span>
					</button>
				</div>
			</Reveal>
		</div>
	);
}
