import { Module } from "@nestjs/common";
import { HistoryModule } from "../history/history.module.js";
import { JobsModule } from "../jobs/jobs.module.js";
import { LlmModule } from "../llm/llm.module.js";
import { PluginsModule } from "../plugins/plugins.module.js";
import { SchedulerModule } from "../scheduler/scheduler.module.js";
import { GamingController } from "./gaming.controller.js";
import { GamingIntelligenceController } from "./gaming-intelligence.controller.js";
import { GamingIntelligenceService } from "./gaming-intelligence.service.js";
import { GamingJobsRegistrar } from "./gaming-jobs.registrar.js";
import { GamingService } from "./gaming.service.js";
import { SteamStoreService } from "./steam-store.service.js";

/**
 * Gaming module (v1.8.4) — the bundled System Plugin's engine side.
 *
 * Depends on HistoryModule (settings store), PluginsModule (the enable gate
 * that Settings toggles), SchedulerModule (the periodic refresh it registers
 * itself), LlmModule (the already-configured provider used by the explicit
 * patch-intelligence actions) and JobsModule (v1.8.5 — Gaming analyses run as
 * visible background jobs). Registers after those modules in AppModule.
 */
@Module({
	imports: [
		HistoryModule,
		LlmModule,
		PluginsModule,
		SchedulerModule,
		JobsModule,
	],
	controllers: [GamingController, GamingIntelligenceController],
	providers: [
		GamingService,
		SteamStoreService,
		GamingIntelligenceService,
		GamingJobsRegistrar,
	],
	exports: [GamingService, GamingIntelligenceService],
})
export class GamingModule {}
