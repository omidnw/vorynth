import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

/**
 * Dev-only route guard (v1.8.3).
 *
 * Wraps developer-tool pages (e.g. /dev/sources) so they only render in dev
 * builds. In a production build Vite compiles `import.meta.env.DEV` to `false`,
 * so the guard redirects to "/" — the page is unreachable and has no sidebar
 * entry (hidden like /design-system).
 */
export function DevOnly({ children }: { children: ReactNode }) {
	if (!import.meta.env.DEV) {
		return <Navigate to="/" replace />;
	}
	return <>{children}</>;
}
