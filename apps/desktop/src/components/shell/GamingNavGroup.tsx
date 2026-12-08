import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/Icon";
import { SidebarNavItem } from "./SidebarNav";

/**
 * Gaming sidebar group (v1.8.5) — the plugin's three surfaces live directly
 * under Gaming instead of hiding History/Saved images behind an overflow menu:
 * the main reader, its dedicated AI history, and the images the reader kept.
 * Auto-expands on any /gaming route.
 */
export function GamingNavGroup() {
	const { t } = useTranslation();
	const location = useLocation();
	const navigate = useNavigate();
	const [expanded, setExpanded] = useState(false);
	const onGaming = location.pathname.startsWith("/gaming");

	useEffect(() => {
		setExpanded(onGaming);
	}, [onGaming]);

	return (
		<div>
			<div className="relative">
				<SidebarNavItem
					to="/gaming"
					icon="sports_esports"
					label={t("nav.gaming")}
					isActive={(pathname) => pathname === "/gaming"}
				/>
				<button
					type="button"
					onClick={() => setExpanded((value) => !value)}
					aria-label={
						expanded
							? t("gaming.navGamingCollapse")
							: t("gaming.navGamingExpand")
					}
					aria-expanded={expanded}
					className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-primary"
				>
					<Icon
						name="expand_more"
						className={cn(
							"text-[18px] transition-transform duration-200",
							expanded && "rotate-180",
						)}
					/>
				</button>
			</div>

			{expanded ? (
				<div className="ms-3 mt-1 space-y-1 border-s border-outline-variant ps-2 animate-fade-in">
					<ChildItem
						icon="sports_esports"
						label={t("gaming.title")}
						active={location.pathname === "/gaming"}
						onClick={() => navigate("/gaming")}
					/>
					<ChildItem
						icon="history"
						label={t("gaming.historyMenu")}
						active={location.pathname.startsWith("/gaming/history")}
						onClick={() => navigate("/gaming/history")}
					/>
					<ChildItem
						icon="photo_library"
						label={t("gaming.imagesMenu")}
						active={location.pathname.startsWith("/gaming/images")}
						onClick={() => navigate("/gaming/images")}
					/>
				</div>
			) : null}
		</div>
	);
}

function ChildItem({
	icon,
	label,
	active,
	onClick,
}: {
	icon: string;
	label: string;
	active: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-current={active ? "page" : undefined}
			className={cn(
				"flex w-full items-center gap-2 rounded px-2 py-1.5 text-start font-body text-body-sm transition-colors",
				active
					? "bg-primary-container text-on-primary-container"
					: "text-on-surface-variant hover:bg-surface-container-high",
			)}
		>
			<Icon name={icon} className="shrink-0 text-[15px]" />
			<span className="truncate">{label}</span>
		</button>
	);
}
