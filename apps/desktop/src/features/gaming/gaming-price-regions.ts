/**
 * Steam region codes for the Details panel's price table (v1.8.6).
 *
 * Steam's `appdetails` endpoint is region-scoped, so the panel fetches a small
 * default set and lets the reader add any other region on demand. Labels are
 * localized with `Intl.DisplayNames`, avoiding 30 region names × 10 catalogs.
 */

/** The regions shown immediately (US is the base price from the details). */
export const DEFAULT_PRICE_REGIONS = ["US", "GB", "DE", "JP", "BR", "TR"];

/** Regions the reader can add from the picker. */
export const PRICE_REGION_OPTIONS = [
	"US",
	"GB",
	"DE",
	"FR",
	"ES",
	"IT",
	"NL",
	"PL",
	"RU",
	"UA",
	"TR",
	"CN",
	"JP",
	"KR",
	"IN",
	"BR",
	"MX",
	"CA",
	"AU",
	"AR",
	"CL",
	"ZA",
	"EG",
	"SA",
	"AE",
	"ID",
	"TH",
	"VN",
	"KZ",
];

/** Localized region name; falls back to the two-letter code. */
export function regionName(code: string, locale: string): string {
	try {
		const name = new Intl.DisplayNames([locale], { type: "region" }).of(code);
		return name && name !== code ? name : code;
	} catch {
		return code;
	}
}

/** The system's region (e.g. "DE"), or null when the runtime has none. */
export function localRegion(): string | null {
	try {
		const locale = Intl.DateTimeFormat().resolvedOptions().locale;
		const region = new Intl.Locale(locale).region;
		return region ? region.toUpperCase() : null;
	} catch {
		return null;
	}
}
