import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
	detectSteamPresence,
	parseVdf,
	scanSteamLibraries,
} from "../../src/modules/gaming/steam-local.js";

/**
 * Local Steam reader (v1.8.4). Synthetic libraries only — never the real Steam
 * folder. Covers presence-only detection, VDF bounds, multiple libraries,
 * duplicate AppIDs, malformed manifests, and legacy libraryfolders formats.
 */

const dirs: string[] = [];

function makeDir(prefix = "vorynth-steam-"): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	dirs.push(dir);
	return dir;
}

afterEach(() => {
	for (const dir of dirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

function write(path: string, body: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, body, "utf8");
}

function acf(appId: string, name: string, extra = ""): string {
	return `"AppState"
{
	"appid"		"${appId}"
	"name"		"${name}"
	"installdir"		"${name.replace(/\s+/g, "")}"
	${extra}
}
`;
}

function libraryVdf(paths: string[]): string {
	const entries = paths
		.map(
			(path, index) =>
				`\t"${index}"
	{
		"path"		"${path}"
		"apps"
		{
			"730"		"123"
		}
	}`,
		)
		.join("\n");
	return `"libraryfolders"
{
	"contentstatsid"		"123"
${entries}
}
`;
}

describe("steam-local — presence only", () => {
	it("detects a root by its steamapps directory without opening files", () => {
		const root = makeDir();
		mkdirSync(join(root, "steamapps"));
		const presence = detectSteamPresence({ roots: [root] });
		expect(presence).toEqual({ detected: true, root });
	});

	it("is not detected when steamapps is missing", () => {
		const root = makeDir();
		expect(detectSteamPresence({ roots: [root] }).detected).toBe(false);
		expect(
			detectSteamPresence({ roots: [join(root, "missing")] }).detected,
		).toBe(false);
	});

	it("scans an opted-in root with no libraryfolders as the root library", () => {
		const root = makeDir();
		mkdirSync(join(root, "steamapps"));
		write(join(root, "steamapps", "appmanifest_730.acf"), acf("730", "CS2"));
		const scan = scanSteamLibraries(root);
		expect(scan.libraries).toEqual([root]);
		expect(scan.apps).toHaveLength(1);
		expect(scan.apps[0]).toMatchObject({ appId: "730", name: "CS2" });
	});
});

describe("steam-local — VDF parser", () => {
	it("parses nested objects, quoted values, comments and escapes", () => {
		const parsed = parseVdf(`
			// top comment
			"root" {
				"quoted" "hello world"
				"escaped" "a\\"b"
				"nested" { "x" "1" }
			}
		`);
		expect(parsed).toMatchObject({
			root: { quoted: "hello world", escaped: 'a"b', nested: { x: "1" } },
		});
	});

	it("throws on unterminated strings and excessive nesting", () => {
		expect(() => parseVdf('"root" { "x" "unterminated')).toThrow();
		expect(() => parseVdf("{".repeat(20))).toThrow();
		expect(() => parseVdf("x".repeat(1024 * 1024 + 1))).toThrow();
	});
});

describe("steam-local — library scan", () => {
	it("reads multiple libraries, dedupes AppIDs, and skips malformed manifests", () => {
		const root = makeDir();
		const second = makeDir();
		const missing = join(makeDir(), "gone");
		mkdirSync(join(root, "steamapps"));
		mkdirSync(join(second, "steamapps"));
		write(
			join(root, "steamapps", "libraryfolders.vdf"),
			libraryVdf([root, second, missing]),
		);

		write(join(root, "steamapps", "appmanifest_730.acf"), acf("730", "CS2"));
		write(join(root, "steamapps", "appmanifest_570.acf"), acf("570", "Dota 2"));
		// Duplicate AppID in the second library → one entry, duplicates counted.
		write(
			join(second, "steamapps", "appmanifest_730.acf"),
			acf("730", "CS2 Copy"),
		);
		write(
			join(second, "steamapps", "appmanifest_440.acf"),
			acf("440", "Team Fortress 2"),
		);
		// Malformed: the id does not match the filename.
		write(join(second, "steamapps", "appmanifest_999.acf"), acf("998", "Bad"));
		// Malformed: empty name.
		write(join(second, "steamapps", "appmanifest_888.acf"), acf("888", ""));

		const scan = scanSteamLibraries(root);
		expect(scan.libraries).toHaveLength(2);
		expect(scan.apps.map((a) => a.appId).sort()).toEqual(["440", "570", "730"]);
		expect(scan.apps.find((a) => a.appId === "730")?.name).toBe("CS2");
		expect(scan.duplicates).toBe(1);
		expect(scan.skipped).toBeGreaterThanOrEqual(3); // missing library + 2 bad manifests
	});

	it("supports the legacy numeric libraryfolders format", () => {
		const root = makeDir();
		const second = makeDir();
		mkdirSync(join(root, "steamapps"));
		mkdirSync(join(second, "steamapps"));
		write(
			join(root, "steamapps", "libraryfolders.vdf"),
			`"libraryfolders" { "1" "${second}" }`,
		);
		write(
			join(second, "steamapps", "appmanifest_620.acf"),
			acf("620", "Portal 2"),
		);
		const scan = scanSteamLibraries(root);
		expect(scan.apps.map((a) => a.appId)).toContain("620");
		expect(scan.libraries).toHaveLength(2);
	});

	it("never throws on a corrupt libraryfolders.vdf or manifest", () => {
		const root = makeDir();
		mkdirSync(join(root, "steamapps"));
		write(join(root, "steamapps", "libraryfolders.vdf"), '"broken" {');
		write(join(root, "steamapps", "appmanifest_730.acf"), '"AppState" {');
		expect(() => scanSteamLibraries(root)).not.toThrow();
		const scan = scanSteamLibraries(root);
		expect(scan.libraries).toEqual([root]);
		expect(scan.apps).toEqual([]);
	});
});
