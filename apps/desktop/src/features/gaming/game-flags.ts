/**
 * Name-derived review badges (v1.8.5).
 *
 * Steam exposes no "test build"/"demo" flag in the news API, so these badges
 * are deliberately limited to explicit words in the game's own title. They are
 * labels only: they change no behavior and never hide a game.
 */
export function gameFlags(title: string): { test: boolean; demo: boolean } {
	const value = (title ?? "").toLowerCase();
	return {
		test: /\btest\b|test[-\s]?server|public[-\s]?test|\bptr\b/.test(value),
		demo: /\bdemo\b/.test(value),
	};
}
