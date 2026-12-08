import {
	BadRequestException,
	Body,
	Controller,
	Get,
	Header,
	Inject,
	NotFoundException,
	Param,
	Post,
	Query,
	UseGuards,
} from "@nestjs/common";
import type {
	GamingIntelligenceList,
	GamingIntelligenceRecord,
	GamingIntelligenceStatus,
	GenerateGamingIntelligenceInput,
	Job,
} from "@vorynth/types";
import { LocalCapabilityGuard } from "../../common/security/local-capability.guard.js";
import { JobsService } from "../jobs/jobs.service.js";
import { GamingIntelligenceService } from "./gaming-intelligence.service.js";

/**
 * Dedicated Gaming patch-intelligence routes (v1.8.4).
 *
 * Every route is gated by the trusted-desktop capability: generation reads
 * private cached game notes and spends LLM tokens, and history contains those
 * game-focused records. They never expose News/Archive data and never accept
 * a source URL or patch text from the caller.
 *
 *   GET  /gaming/intelligence/status      model availability + AI language
 *   POST /gaming/games/:appId/intelligence  explicit Brief/Summary/Compare
 *   POST /gaming/games/:appId/intelligence/job  the same, as a visible job
 *   GET  /gaming/history?game=&provider=&kind=
 *   GET  /gaming/history/:id              reopen a stored cited record
 */
@Controller("gaming")
@UseGuards(LocalCapabilityGuard)
export class GamingIntelligenceController {
	constructor(
		@Inject(GamingIntelligenceService)
		private readonly intelligence: GamingIntelligenceService,
		@Inject(JobsService) private readonly jobs: JobsService,
	) {}

	@Get("intelligence/status")
	@Header("Cache-Control", "no-store")
	status(): Promise<GamingIntelligenceStatus> {
		return this.intelligence.status();
	}

	@Post("games/:appId/intelligence")
	@Header("Cache-Control", "no-store")
	generate(
		@Param("appId") appId: string,
		@Body() body: GenerateGamingIntelligenceInput,
		@Query("provider") provider?: string,
	): Promise<GamingIntelligenceRecord> {
		return this.intelligence.generate(
			appId,
			body ?? ({} as GenerateGamingIntelligenceInput),
			provider,
		);
	}

	/**
	 * v1.8.5 — the reader's Brief/Summary/Compare buttons start this job, so the
	 * page never waits on a slow provider and the work survives navigation.
	 */
	@Post("games/:appId/intelligence/job")
	@Header("Cache-Control", "no-store")
	async generateJob(
		@Param("appId") appId: string,
		@Body() body: GenerateGamingIntelligenceInput,
		@Query("provider") provider?: string,
	): Promise<Job> {
		const kind = body?.kind;
		if (kind !== "brief" && kind !== "summary" && kind !== "compare") {
			throw new BadRequestException({
				code: "GAMING_INVALID_KIND",
				message: "Choose Brief, Summary or Compare.",
			});
		}
		return this.jobs.start({
			kind: "gaming",
			input: {
				appId,
				provider,
				kind,
				latestNoteId: body.latestNoteId,
				baselineNoteId: body.baselineNoteId,
				noteKind: body.noteKind,
				regenerate: body.regenerate,
			},
		});
	}

	@Get("history")
	@Header("Cache-Control", "no-store")
	history(
		@Query("game") game?: string,
		@Query("provider") provider?: string,
		@Query("kind") kind?: string,
	): Promise<GamingIntelligenceList> {
		return this.intelligence.list({ game, provider, kind });
	}

	@Get("history/:id")
	@Header("Cache-Control", "no-store")
	async entry(@Param("id") id: string): Promise<GamingIntelligenceRecord> {
		const record = await this.intelligence.get(id);
		if (!record) {
			throw new NotFoundException(`Gaming history entry ${id} not found`);
		}
		return record;
	}
}
