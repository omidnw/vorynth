import { Inject, Injectable } from "@nestjs/common";
import { GamingIntelligenceService } from "./gaming-intelligence.service.js";
import { registerGamingJobRunner } from "./gaming-jobs.js";

/**
 * Registers the `gaming` job runner as soon as the module is constructed, so a
 * job persisted before a restart can resume in `JobsService.onModuleInit`
 * (which runs after every provider exists).
 */
@Injectable()
export class GamingJobsRegistrar {
	constructor(
		@Inject(GamingIntelligenceService)
		intelligence: GamingIntelligenceService,
	) {
		registerGamingJobRunner(intelligence);
	}
}
