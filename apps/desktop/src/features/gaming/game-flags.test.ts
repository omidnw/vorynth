import { describe, expect, it } from "vitest";
import { gameFlags } from "@/features/gaming/game-flags.js";

describe("gameFlags", () => {
	it("marks explicit test builds", () => {
		expect(
			gameFlags("Tom Clancy's Rainbow Six Siege - Test Server"),
		).toMatchObject({ test: true, demo: false });
		expect(gameFlags("Counter-Strike 2 Public Test")).toMatchObject({
			test: true,
		});
		expect(gameFlags("Some Game PTR")).toMatchObject({ test: true });
	});

	it("marks explicit demos", () => {
		expect(gameFlags("Farming Simulator 25 Demo")).toMatchObject({
			demo: true,
			test: false,
		});
	});

	it("leaves normal titles unmarked", () => {
		expect(gameFlags("Satisfactory")).toEqual({ test: false, demo: false });
		expect(gameFlags("Contest Arena")).toEqual({ test: false, demo: false });
	});
});
