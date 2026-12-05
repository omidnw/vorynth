import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useGamingEnabled } from "@/features/gaming/use-gaming-enabled.js";

/**
 * Route guard for the bundled Gaming System Plugin (v1.8.4).
 *
 * Gaming is on by default and toggled in ordinary Settings. Turning it off
 * hides its sidebar entry and this guard redirects a direct `/gaming` visit
 * home — the plugin's data routes refuse in the engine too, so nothing can
 * bypass the opt-out.
 */
export function RequireGaming({ children }: { children: ReactNode }) {
	const { enabled, loading } = useGamingEnabled();
	if (loading) return null;
	if (!enabled) return <Navigate to="/" replace />;
	return <>{children}</>;
}
