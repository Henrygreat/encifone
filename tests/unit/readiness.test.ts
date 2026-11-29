import { afterEach, expect, it, vi } from "vitest";
import { checkReadiness } from "@/lib/health";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("bounds both unavailable dependencies with one concurrent deadline", async () => {
  vi.useFakeTimers();
  vi.spyOn(prisma, "$queryRaw").mockImplementation(() => new Promise(() => {}) as never);
  vi.spyOn(redis, "ping").mockImplementation(() => new Promise(() => {}));
  const result = checkReadiness();
  await vi.advanceTimersByTimeAsync(3000);
  await expect(result).resolves.toEqual({ ready: false, checks: { database: "error", redis: "error" } });
});

it("reports dependency status without exposing diagnostic details or retaining timers", async () => {
  vi.useFakeTimers();
  vi.spyOn(prisma, "$queryRaw").mockResolvedValue([]);
  vi.spyOn(redis, "ping").mockRejectedValue(new Error("private connection details"));
  await expect(checkReadiness()).resolves.toEqual({ ready: false, checks: { database: "ok", redis: "error" } });
  expect(vi.getTimerCount()).toBe(0);
});
