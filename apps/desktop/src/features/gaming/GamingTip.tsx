import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Icon } from "@/components/ui/Icon";
import {
	fetchSettings,
	patchSettings,
} from "@/features/history/history-api.js";

/**
 * Dismissible Gaming tips (v1.8.5).
 *
 * Tips are stored in the existing `ui.tipsDismissed` setting (one array for
 * the whole app), so "Don't show this again" survives restarts and Settings
 * can restore every Gaming tip with one action. Tip ids are prefixed with
 * `gaming-` so the reset never touches unrelated tips.
 */

const TIP_PREFIX = "gaming-";

function useDismissedTips() {
	const queryClient = useQueryClient();
	const settings = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
		staleTime: 30_000,
	});
	const patch = useMutation({
		mutationFn: (changes: Record<string, unknown>) => patchSettings(changes),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["app-settings"] }),
	});
	const dismissed =
		(settings.data?.["ui.tipsDismissed"] as string[] | undefined) ?? [];

	const dismiss = (id: string) => {
		if (dismissed.includes(id)) return;
		patch.mutate({ "ui.tipsDismissed": [...dismissed, id] });
	};
	const restoreAll = () => {
		const remaining = dismissed.filter((id) => !id.startsWith(TIP_PREFIX));
		if (remaining.length === dismissed.length) return;
		patch.mutate({ "ui.tipsDismissed": remaining });
	};

	return { dismissed, dismiss, restoreAll, pending: patch.isPending };
}

/** True when any Gaming tip is currently hidden (Settings reset affordance). */
export function useHasDismissedGamingTips(): boolean {
	const settings = useQuery({
		queryKey: ["app-settings"],
		queryFn: fetchSettings,
		staleTime: 30_000,
	});
	const dismissed =
		(settings.data?.["ui.tipsDismissed"] as string[] | undefined) ?? [];
	return dismissed.some((id) => id.startsWith(TIP_PREFIX));
}

/** Restore every Gaming tip (Settings → Gaming). */
export function useRestoreGamingTips(): {
	restore: () => void;
	pending: boolean;
} {
	const { restoreAll, pending } = useDismissedTips();
	return { restore: restoreAll, pending };
}

export function GamingTip({
	id,
	title,
	children,
	icon = "tips_and_updates",
	className = "",
}: {
	/** Stable id persisted in `ui.tipsDismissed` (must start with `gaming-`). */
	id: string;
	title: string;
	children: ReactNode;
	icon?: string;
	className?: string;
}) {
	const { t } = useTranslation();
	const { dismissed, dismiss, pending } = useDismissedTips();
	if (dismissed.includes(id)) return null;
	return (
		<div
			className={`rounded-lg border border-outline-variant bg-surface-container-high px-3 py-2.5 ${className}`}
		>
			<div className="flex items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-2">
					<Icon
						name={icon}
						className="mt-0.5 shrink-0 text-[18px] text-primary"
					/>
					<div className="min-w-0">
						<p className="font-label text-label-md text-on-surface">{title}</p>
						<div className="mt-0.5 font-body text-body-sm text-on-surface-variant">
							{children}
						</div>
					</div>
				</div>
				<button
					type="button"
					onClick={() => dismiss(id)}
					disabled={pending}
					className="shrink-0 font-label text-label-sm uppercase tracking-wider text-on-tertiary-container transition-colors hover:text-primary disabled:opacity-60"
				>
					{t("gaming.tipDismiss")}
				</button>
			</div>
		</div>
	);
}

/** Tip ids used by the Gaming surface (reset = all `gaming-*` ids). */
export const GAMING_TIP_IDS = {
	libraryFirstThree: "gaming-library-first-three",
	steamLibraryKey: "gaming-steam-library-key",
	followingSort: "gaming-following-sort",
	favoriteSelection: "gaming-favorite-selection",
	gameDetails: "gaming-game-details",
	intelligenceJob: "gaming-intelligence-job",
} as const;
