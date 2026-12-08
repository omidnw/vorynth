import { describe, expect, it } from "vitest";
import {
	collectGameFilterOptions,
	countActiveGameFilters,
	EMPTY_GAME_FILTERS,
	gameMatchesFilters,
	type GameFilterState,
} from "@/features/gaming/game-filters.js";
import type { GamingGameMeta } from "@vorynth/types";

const META: GamingGameMeta = {
	type: "game",
	releaseDate: "Mar 25, 2013",
	developers: ["Digital Extremes"],
	publishers: ["Digital Extremes"],
	genres: ["Action", "RPG"],
	features: ["Co-op", "Steam Workshop"],
	platforms: { windows: true, mac: false, linux: false },
	free: true,
	price: null,
	languages: ["English", "German"],
};

function filters(overrides: Partial<GameFilterState>): GameFilterState {
	return { ...EMPTY_GAME_FILTERS, ...overrides };
}

describe("game filters", () => {
	it("collects only values that exist and de-duplicates them", () => {
		const options = collectGameFilterOptions([
			META,
			{ ...META, type: "dlc", genres: ["Action"], developers: [] },
			null,
		]);
		expect(options.types).toEqual(["dlc", "game"]);
		expect(options.genres).toEqual(["Action", "RPG"]);
		expect(options.platforms).toEqual(["windows"]);
		expect(options.prices).toEqual(["free"]);
	});

	it("matches metadata fields and hides games without details when filtering", () => {
		expect(gameMatchesFilters(META, EMPTY_GAME_FILTERS)).toBe(true);
		expect(gameMatchesFilters(null, EMPTY_GAME_FILTERS)).toBe(true);
		expect(gameMatchesFilters(META, filters({ genre: "RPG" }))).toBe(true);
		expect(gameMatchesFilters(META, filters({ genre: "Sports" }))).toBe(false);
		expect(gameMatchesFilters(META, filters({ platform: "mac" }))).toBe(false);
		expect(gameMatchesFilters(META, filters({ price: "free" }))).toBe(true);
		expect(gameMatchesFilters(META, filters({ price: "paid" }))).toBe(false);
		expect(
			gameMatchesFilters(META, filters({ developer: "Digital Extremes" })),
		).toBe(true);
		// No cached details cannot truthfully match a metadata filter.
		expect(gameMatchesFilters(null, filters({ genre: "RPG" }))).toBe(false);
	});

	it("splits comma-joined provider labels into separate options", () => {
		const options = collectGameFilterOptions([
			{
				...META,
				developers: ["2K, Firaxis Games"],
				publishers: ["2K, Aspyr (Mac), Aspyr (Linux)"],
			},
		]);
		expect(options.developers).toEqual(["2K", "Firaxis Games"]);
		expect(options.publishers).toEqual(["2K", "Aspyr (Linux)", "Aspyr (Mac)"]);
	});

	it("matches text fields by case-insensitive substring", () => {
		const twoK = {
			...META,
			publishers: ["2K Games, Aspyr (Mac)"],
			developers: ["Visual Concepts"],
			genres: ["Action RPG"],
		};
		expect(gameMatchesFilters(twoK, filters({ publisher: "2k" }))).toBe(true);
		expect(gameMatchesFilters(twoK, filters({ publisher: "2K" }))).toBe(true);
		expect(gameMatchesFilters(twoK, filters({ publisher: "games" }))).toBe(
			true,
		);
		expect(gameMatchesFilters(twoK, filters({ publisher: "Ubisoft" }))).toBe(
			false,
		);
		// A comma-joined publisher is still matched by its individual parts.
		expect(gameMatchesFilters(twoK, filters({ publisher: "aspyr" }))).toBe(
			true,
		);
		expect(gameMatchesFilters(twoK, filters({ developer: "visual" }))).toBe(
			true,
		);
		expect(gameMatchesFilters(twoK, filters({ genre: "rpg" }))).toBe(true);
	});

	it("matches the release window and counts active filters", () => {
		const recent = { ...META, releaseDate: "Jan 5, 2026" };
		expect(gameMatchesFilters(recent, filters({ release: "2y" }))).toBe(true);
		expect(gameMatchesFilters(META, filters({ release: "2y" }))).toBe(false);
		expect(
			countActiveGameFilters(filters({ genre: "RPG", platform: "windows" })),
		).toBe(2);
	});
});
