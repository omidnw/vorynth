import { Global, Module } from "@nestjs/common";
import { LocalCapabilityService } from "./local-capability.js";
import { LocalCapabilityGuard } from "./local-capability.guard.js";

/**
 * Shared trusted-desktop capability (v1.8.4). Global so every module that
 * exposes private local data or operations (Gaming, Backup) reuses the SAME
 * per-process token instead of generating a second secret.
 */
@Global()
@Module({
	providers: [LocalCapabilityService, LocalCapabilityGuard],
	exports: [LocalCapabilityService, LocalCapabilityGuard],
})
export class LocalCapabilityModule {}
