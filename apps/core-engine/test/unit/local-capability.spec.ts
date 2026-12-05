import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { LocalCapabilityGuard } from "../../src/common/security/local-capability.guard.js";
import {
	LOCAL_CAPABILITY_HEADER,
	LocalCapabilityService,
} from "../../src/common/security/local-capability.js";

/**
 * Trusted-desktop capability checks (v1.8.4). Nothing here touches real Steam
 * or real app data; the token is a synthetic test value.
 */

const TOKEN = "test-capability-0123456789abcdef0123456789abcdef";

function service(): LocalCapabilityService {
	process.env.VORYNTH_LOCAL_CAPABILITY = TOKEN;
	return new LocalCapabilityService();
}

function context(headers: Record<string, string | string[] | undefined>) {
	return {
		switchToHttp: () => ({
			getRequest: () => ({ headers }),
		}),
	} as unknown as ExecutionContext;
}

afterEach(() => {
	delete process.env.VORYNTH_LOCAL_CAPABILITY;
});

describe("LocalCapabilityService", () => {
	it("accepts the exact capability and rejects missing/incorrect values", () => {
		const capability = service();
		expect(capability.isAuthorized({ [LOCAL_CAPABILITY_HEADER]: TOKEN })).toBe(
			true,
		);
		expect(capability.isAuthorized({})).toBe(false);
		expect(
			capability.isAuthorized({ [LOCAL_CAPABILITY_HEADER]: "wrong-token" }),
		).toBe(false);
		expect(
			capability.isAuthorized({
				[LOCAL_CAPABILITY_HEADER]: `${TOKEN}x`,
			}),
		).toBe(false);
		expect(
			capability.isAuthorized({
				[LOCAL_CAPABILITY_HEADER]: [TOKEN, "other"],
			}),
		).toBe(true);
	});
});

describe("LocalCapabilityGuard", () => {
	it("allows a request carrying the trusted-desktop capability", () => {
		const guard = new LocalCapabilityGuard(service());
		expect(
			guard.canActivate(context({ [LOCAL_CAPABILITY_HEADER]: TOKEN })),
		).toBe(true);
	});

	it("fails closed for missing, forged, or unrelated requests", () => {
		const guard = new LocalCapabilityGuard(service());
		expect(() => guard.canActivate(context({}))).toThrow(ForbiddenException);
		expect(() =>
			guard.canActivate(context({ [LOCAL_CAPABILITY_HEADER]: "forged" })),
		).toThrow(ForbiddenException);
		// Origin/loopback/Host are irrelevant to the decision.
		expect(() =>
			guard.canActivate(
				context({
					origin: "tauri://localhost",
					host: "127.0.0.1:34117",
				}),
			),
		).toThrow(ForbiddenException);
	});
});
