/**
 * Hard timeout for one model round trip (v1.8.5).
 *
 * Provider SDKs may retry a transient 503/429 with long exponential backoff.
 * Without a bound, a background Gaming job can sit in "running" for minutes
 * and a foreground request appears hung. The timeout turns that into a normal
 * provider error, which the caller can explain or retry once.
 */
export const DEFAULT_LLM_TIMEOUT_MS = 120_000;

export async function invokeWithTimeout<T>(
	run: (signal: AbortSignal) => Promise<T>,
	timeoutMs: number = DEFAULT_LLM_TIMEOUT_MS,
): Promise<T> {
	const controller = new AbortController();
	const seconds = Math.round(timeoutMs / 1000);
	const timeoutError = () =>
		new Error(`The AI provider did not answer within ${seconds}s.`);
	// Abort is best effort (some SDKs don't forward the signal); the race below
	// guarantees the caller is released either way.
	const timer = setTimeout(() => controller.abort(timeoutError()), timeoutMs);
	let raceTimer: ReturnType<typeof setTimeout> | undefined;
	const timeout = new Promise<never>((_resolve, reject) => {
		raceTimer = setTimeout(() => reject(timeoutError()), timeoutMs + 250);
	});
	try {
		return await Promise.race([run(controller.signal), timeout]);
	} finally {
		clearTimeout(timer);
		if (raceTimer) clearTimeout(raceTimer);
	}
}
