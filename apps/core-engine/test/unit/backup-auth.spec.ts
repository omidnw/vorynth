import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
	FastifyAdapter,
	type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import type { FastifyInstance } from "fastify";
import { LocalCapabilityModule } from "../../src/common/security/local-capability.module.js";
import { BackupController } from "../../src/modules/backup/backup.controller.js";
import { BackupService } from "../../src/modules/backup/backup.service.js";

/**
 * Backup authorization (v1.8.4). A backup contains the whole DB, including
 * private local Steam imports; saved snapshots are equally sensitive. These
 * tests use a synthetic snapshot file and a stubbed service — no real DB,
 * backups, or user data.
 */

const TOKEN = "backup-test-capability-0123456789abcdef0123456789abcdef";

interface Snapshot {
	name: string;
	path: string;
}

const state: { snapshot: Snapshot | null } = { snapshot: null };
const tempDirs: string[] = [];

const backupStub = {
	export: async () => ({
		path: state.snapshot?.path ?? "",
		sizeBytes: 18,
		createdAt: "2026-01-01T00:00:00Z",
	}),
	list: async () =>
		state.snapshot
			? [
					{
						name: state.snapshot.name,
						path: state.snapshot.path,
						sizeBytes: 18,
						createdAt: "2026-01-01T00:00:00Z",
						kind: "vorynth-backup" as const,
					},
				]
			: [],
	resolve: async () => state.snapshot?.path ?? "",
	restore: async () => ({ ok: true, message: "ok" }),
	remove: async () => ({ ok: true }),
	deleteAll: async () => ({ ok: true, message: "ok" }),
};

@Module({
	imports: [LocalCapabilityModule],
	controllers: [BackupController],
	providers: [{ provide: BackupService, useValue: backupStub }],
})
class TestBackupModule {}

function makeSnapshot(): Snapshot {
	const dir = mkdtempSync(join(tmpdir(), "vorynth-backup-auth-"));
	tempDirs.push(dir);
	const name = "vorynth-2026-01-01.vorynth-backup";
	const path = join(dir, name);
	writeFileSync(path, "synthetic-snapshot", "utf8");
	return { name, path };
}

async function makeApp(): Promise<{
	app: NestFastifyApplication;
	fastify: FastifyInstance;
}> {
	process.env.VORYNTH_LOCAL_CAPABILITY = TOKEN;
	const app = await NestFactory.create<NestFastifyApplication>(
		TestBackupModule,
		new FastifyAdapter(),
	);
	app.useLogger(false);
	await app.init();
	return { app, fastify: app.getHttpAdapter().getInstance() };
}

beforeEach(() => {
	state.snapshot = makeSnapshot();
	process.env.VORYNTH_LOCAL_CAPABILITY = TOKEN;
});

afterEach(() => {
	state.snapshot = null;
	delete process.env.VORYNTH_LOCAL_CAPABILITY;
	for (const dir of tempDirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

describe("backup authorization", () => {
	it("denies unauthenticated list/export/download, including saved snapshots", async () => {
		const snapshot = state.snapshot!;
		const { app, fastify } = await makeApp();
		try {
			for (const request of [
				{ method: "GET" as const, url: "/backup" },
				{ method: "POST" as const, url: "/backup/export" },
				{ method: "GET" as const, url: `/backup/${snapshot.name}/file` },
				{ method: "POST" as const, url: "/backup/delete-all" },
			]) {
				const response = await fastify.inject(request);
				expect(response.statusCode).toBe(403);
			}
		} finally {
			await app.close();
		}
	});

	it("allows the trusted desktop proof and protects private responses from caching", async () => {
		const snapshot = state.snapshot!;
		const { app, fastify } = await makeApp();
		const headers = { "x-vorynth-local-capability": TOKEN };
		try {
			const list = await fastify.inject({
				method: "GET",
				url: "/backup",
				headers,
			});
			expect(list.statusCode).toBe(200);
			expect(list.headers["cache-control"]).toBe("no-store");
			expect(list.json().backups[0].name).toBe(snapshot.name);

			const exported = await fastify.inject({
				method: "POST",
				url: "/backup/export",
				headers,
			});
			expect(exported.statusCode).toBe(201);
			expect(exported.headers["cache-control"]).toBe("no-store");

			const download = await fastify.inject({
				method: "GET",
				url: `/backup/${snapshot.name}/file`,
				headers,
			});
			expect(download.statusCode).toBe(200);
			expect(download.body).toBe("synthetic-snapshot");
			expect(download.headers["cache-control"]).toBe("private, no-store");
			expect(download.headers["pragma"]).toBe("no-cache");
		} finally {
			await app.close();
		}
	});
});
