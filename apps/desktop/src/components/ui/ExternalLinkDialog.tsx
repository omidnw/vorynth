import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTextDirection } from "@/i18n";
import { cn } from "@/lib/cn";
import { isVerifiedSteamUrl } from "@/lib/steam-url.js";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { Button } from "./Button";
import { Icon } from "./Icon";

/**
 * External-link confirmation (v1.8.4).
 *
 * Patch notes contain bare URLs. Vorynth never follows one on click: the reader
 * intercepts the link and shows this dialog first, because the link leaves the
 * app for the system browser. It also states whether the address is a verified
 * Steam (Valve) domain or a miscellaneous external source.
 */

export function ExternalLinkDialog({
	url,
	onClose,
	steamAvailable = false,
	onOpenInSteam,
}: {
	/** The address awaiting confirmation; null closes the dialog. */
	url: string | null;
	onClose: () => void;
	/** True when a Steam client can receive this link. */
	steamAvailable?: boolean;
	/** Launch the URL inside the Steam client; resolves false on failure. */
	onOpenInSteam?: (url: string) => Promise<boolean>;
}) {
	const { t } = useTranslation();
	const textDir = useTextDirection();
	const cancelRef = useRef<HTMLButtonElement>(null);
	const [steamFailed, setSteamFailed] = useState(false);
	const open = Boolean(url);
	const verified = url ? isVerifiedSteamUrl(url) : false;
	const canOpenInSteam =
		verified && steamAvailable && typeof onOpenInSteam === "function";

	useBodyScrollLock(open);

	useEffect(() => {
		if (!open) return;
		setSteamFailed(false);
		cancelRef.current?.focus({ preventScroll: true });
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onClose]);

	if (!url) return null;

	const follow = () => {
		// The user explicitly confirmed; open in the system browser.
		window.open(url, "_blank", "noopener,noreferrer");
		onClose();
	};
	const openInSteam = () => {
		if (!onOpenInSteam) return;
		void onOpenInSteam(url).then((opened) => {
			if (opened) onClose();
			else setSteamFailed(true);
		});
	};

	return (
		<div
			className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-6 backdrop-blur-[1px] animate-fade-in"
			role="alertdialog"
			aria-modal="true"
			aria-labelledby="external-link-title"
			aria-describedby="external-link-body"
			onClick={(event) => {
				if (event.target === event.currentTarget) onClose();
			}}
		>
			<div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container shadow-2xl animate-scale-in">
				<div className="flex items-center gap-4 p-6 pb-0">
					<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
						<Icon name="open_in_new" fill className="text-[20px]" />
					</span>
					<div className="min-w-0">
						<h2
							id="external-link-title"
							className="font-headline text-headline-sm text-on-surface"
						>
							{t("gaming.externalLink.title")}
						</h2>
					</div>
				</div>

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6">
					<p
						id="external-link-body"
						className="mt-3 font-body text-body-md leading-relaxed text-on-surface-variant"
					>
						{t("gaming.externalLink.body")}
					</p>

					<div
						className={cn(
							"mt-4 flex items-start gap-3 rounded-lg border p-3",
							verified
								? "border-primary/40 bg-primary-container/40"
								: "border-outline-variant bg-surface-container-high",
						)}
					>
						<Icon
							name={verified ? "verified_user" : "public"}
							className={cn(
								"mt-0.5 text-[20px]",
								verified ? "text-primary" : "text-on-surface-variant",
							)}
						/>
						<div className="min-w-0">
							<p className="font-label text-label-md text-on-surface">
								{verified
									? t("gaming.externalLink.steamVerified")
									: t("gaming.externalLink.miscellaneous")}
							</p>
							<p
								className="mt-0.5 font-body text-body-sm text-on-surface-variant"
								dir={textDir(
									verified
										? t("gaming.externalLink.steamHint")
										: t("gaming.externalLink.miscellaneousHint"),
								)}
							>
								{verified
									? t("gaming.externalLink.steamHint")
									: t("gaming.externalLink.miscellaneousHint")}
							</p>
						</div>
					</div>

					<p className="mt-4 font-label text-label-sm uppercase tracking-widest text-on-tertiary-container">
						{t("gaming.externalLink.address")}
					</p>
					<p
						dir="ltr"
						className="mt-1 break-all rounded border border-outline-variant bg-surface-container-low p-3 font-mono text-[12px] leading-relaxed text-on-surface"
					>
						{url}
					</p>
				</div>

				<div className="flex flex-col gap-2 border-t border-outline-variant px-6 py-4">
					{steamFailed ? (
						<p role="alert" className="font-body text-body-sm text-error">
							{t("gaming.externalLink.steamFailed")}
						</p>
					) : null}
					<div className="flex flex-wrap items-start justify-between gap-3">
						<Button ref={cancelRef} variant="ghost" size="sm" onClick={onClose}>
							{t("gaming.externalLink.cancel")}
						</Button>
						<div className="flex flex-wrap items-start gap-2">
							<Button
								variant={canOpenInSteam ? "secondary" : "primary"}
								size="sm"
								icon="open_in_new"
								onClick={follow}
							>
								{t("gaming.externalLink.open")}
							</Button>
							{canOpenInSteam ? (
								<div className="flex flex-col items-center gap-1">
									<Button size="sm" icon="sports_esports" onClick={openInSteam}>
										{t("gaming.externalLink.openInSteam")}
									</Button>
									<span className="rounded bg-primary-container px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-primary-container">
										{t("gaming.externalLink.recommended")}
									</span>
								</div>
							) : null}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
