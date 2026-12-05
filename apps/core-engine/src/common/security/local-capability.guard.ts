import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { CanActivate, ExecutionContext } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { LocalCapabilityService } from "./local-capability.js";

/**
 * Hard gate for private local-Steam routes. Never relies on CORS, Origin,
 * Host, loopback addresses, or network mode. A missing, malformed, or stale
 * capability is denied. Uses `ForbiddenException` without echoing the token.
 */
@Injectable()
export class LocalCapabilityGuard implements CanActivate {
	constructor(
		@Inject(LocalCapabilityService)
		private readonly capability: LocalCapabilityService,
	) {}

	canActivate(context: ExecutionContext): boolean {
		const request = context.switchToHttp().getRequest<FastifyRequest>();
		if (!this.capability.isAuthorized(request.headers)) {
			throw new ForbiddenException({
				code: "LOCAL_CAPABILITY_REQUIRED",
				message:
					"This Gaming feature is available only in the Vorynth desktop app.",
			});
		}
		return true;
	}
}
