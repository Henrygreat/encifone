import { expect, it, vi } from "vitest";

const { redis, queue, add } = vi.hoisted(() => {
  const add = vi.fn().mockResolvedValue({ id: "job" });
  return { redis: vi.fn(function () {}), queue: vi.fn(function () { return { add }; }), add };
});

vi.mock("ioredis", () => ({ default: redis }));
vi.mock("bullmq", () => ({ Queue: queue }));
vi.mock("@/lib/env", () => ({ env: { REDIS_URL: "redis://localhost:6379" } }));

it("opens Redis only on the first enqueue and reuses the queue thereafter", async () => {
  const { enqueueSystemJob } = await import("@/workers/queue-client");
  expect(redis).not.toHaveBeenCalled();
  expect(queue).not.toHaveBeenCalled();

  await expect(enqueueSystemJob("workflow.execute", { executionId: "first" })).resolves.toEqual({ id: "job" });
  await enqueueSystemJob("workflow.execute", { executionId: "second" });

  expect(redis).toHaveBeenCalledTimes(1);
  expect(queue).toHaveBeenCalledTimes(1);
  expect(add).toHaveBeenLastCalledWith("workflow.execute", { executionId: "second" }, undefined);
});
