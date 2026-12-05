import { useQuery } from "@tanstack/react-query";
import { fetchPlugins } from "@/features/plugins/plugins-api.js";

/**
 * Effective enable state of the bundled Gaming System Plugin (v1.8.4).
 *
 * Reads the plugin registry (the same `["plugins"]` query the Plugins page and
 * the ShellLayout consume), so flipping the Settings toggle updates the
 * sidebar and the route guard without a restart. `loading` lets callers avoid
 * flashing content before the first response.
 */
export function useGamingEnabled(): { enabled: boolean; loading: boolean } {
	const { data, isLoading } = useQuery({
		queryKey: ["plugins"],
		queryFn: fetchPlugins,
		staleTime: 60_000,
	});
	const plugin = data?.find((p) => p.id === "gaming");
	return {
		enabled: plugin?.effectiveEnabled === true,
		loading: isLoading,
	};
}
