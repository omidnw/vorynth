import { regionName } from "@/features/gaming/gaming-price-regions.js";

/**
 * Steam publishes age ratings as board keys (`usk`, `dejus`, `steam_germany`)
 * plus a bare value (`12`). Rendered raw they read like codes. This maps the
 * known boards to a readable name and country so the details panel can show
 * `USK · Germany · 12+` instead of `USK 12`.
 *
 * Unknown boards are still shown (capitalized, underscores removed) — Steam
 * occasionally adds a board and hiding it would lose information.
 */

const BOARD_NAMES: Record<string, string> = {
	esrb: "ESRB",
	pegi: "PEGI",
	usk: "USK",
	oflc: "OFLC",
	cero: "CERO",
	dejus: "DEJUS",
	steam_germany: "Steam Germany",
	rars: "RARS",
	fpb: "FPB",
	mda: "MDA",
	grb: "GRB",
	grac: "GRAC",
	class_ind: "ClassInd",
	iarc: "IARC",
	mro: "MRO",
};

const BOARD_REGIONS: Record<string, string | null> = {
	esrb: "US",
	pegi: "EU",
	usk: "DE",
	oflc: "AU",
	acb: "AU",
	cero: "JP",
	dejus: "BR",
	class_ind: "BR",
	steam_germany: null,
	rars: "RU",
	mro: "RU",
	fpb: "ZA",
	mda: "SG",
	grb: "KR",
	grac: "KR",
	iarc: null,
};

export function ratingBoardName(board: string): string {
	const key = board.trim().toLowerCase();
	const known = BOARD_NAMES[key];
	if (known) return known;
	return key
		.split("_")
		.filter(Boolean)
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(" ");
}

/** A numeric Steam rating means "and up" (12 → 12+). Other labels stay. */
function ratingValue(value: string): string {
	const trimmed = value.trim();
	return /^\d+$/.test(trimmed) ? `${trimmed}+` : trimmed;
}

/** Human-facing label for one rating, localized by `Intl.DisplayNames`. */
export function formatAgeRating(
	rating: { board: string; rating: string },
	locale: string,
): string {
	const key = rating.board.trim().toLowerCase();
	const region = BOARD_REGIONS[key];
	const country = region ? regionName(region, locale) : null;
	return [ratingBoardName(rating.board), country, ratingValue(rating.rating)]
		.filter((part): part is string => Boolean(part))
		.join(" · ");
}
