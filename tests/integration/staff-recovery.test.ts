import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, clientIpFrom, RateLimitUnavailableError } from "@/lib/rate-limit";
import { redis } from "@/lib/redis";
import { errorResponse } from "@/lib/api";
import * as email from "@/modules/identity/invite-email";
import { completeStaffRecovery, currentStaffSession, requestStaffRecovery } from "@/modules/identity/recovery";
import { registerOwner } from "@/modules/identity/service";

it("verifies the mailbox with the correct session and consumes a reset only once", async () => {
  const address = `recovery-${randomUUID()}@test.clientos.invalid`;
  const owner = await registerOwner({ name: "Reviewer", email: address, password: "initial-pass", organisationName: "Test security" });
  const sent = vi.fn<(to: string, subject: string, body: string, token: string) => Promise<string>>().mockResolvedValue("fixture");
  const sender = vi.spyOn(email, "identityEmailSender").mockReturnValue(sent);
  try {
    await requestStaffRecovery("reset", address);
    expect(sent).not.toHaveBeenCalled();
    await requestStaffRecovery("verify", owner.userId);
    const verification = sent.mock.calls[0][3];
    await expect(completeStaffRecovery("verify", verification, { userId: "other" })).rejects.toHaveProperty("issues");
    await completeStaffRecovery("verify", verification, { userId: owner.userId });
    await requestStaffRecovery("reset", address);
    const token = sent.mock.calls[1][3];
    expect(await currentStaffSession(owner.userId, undefined)).toBe(true);
    const outcomes = await Promise.allSettled([1, 2].map(() => completeStaffRecovery("reset", token, { password: "replacement-pass" })));
    expect(outcomes.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(await currentStaffSession(owner.userId, 0)).toBe(false);
    expect(await currentStaffSession(owner.userId, 1)).toBe(true);
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: owner.userId } });
    await expect(bcrypt.compare("replacement-pass", updated.passwordHash!)).resolves.toBe(true);
  } finally {
    sender.mockRestore();
    await prisma.organisation.delete({ where: { id: owner.organisationId } });
    await prisma.user.delete({ where: { id: owner.userId } });
  }
});

it("fails closed during Redis outages and ignores spoofable forwarding headers", async () => {
  const dependency = vi.spyOn(redis, "eval").mockRejectedValue(new Error("fixture connection down"));
  try {
    await expect(checkRateLimit("staff-test", 1, 20, true)).rejects.toBeInstanceOf(RateLimitUnavailableError);
    expect(errorResponse(new RateLimitUnavailableError()).status).toBe(503);
    await expect(checkRateLimit("optional-test", 1, 20)).resolves.toBeUndefined();
    const request = new Request("https://example.test", { headers: { "x-forwarded-for": "192.0.2.10", "x-kora-client-ip": "192.0.2.30" } });
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "x-forwarded-for");
    expect(clientIpFrom(request)).toBe("unknown");
    vi.stubEnv("TRUSTED_CLIENT_IP_HEADER", "x-kora-client-ip");
    expect(clientIpFrom(request)).toBe("192.0.2.30");
  } finally {
    dependency.mockRestore();
    vi.unstubAllEnvs();
  }
});

it("redacts unexpected API errors and returns a diagnostic reference", async () => {
  const response = errorResponse(new Error("sensitive fixture detail"));
  expect(response.status).toBe(500);
  const body = await response.json();
  expect(body).toEqual({ error: "The request could not be processed.", reference: expect.any(String) });
});
