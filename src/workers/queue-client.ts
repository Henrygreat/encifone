import { JobsOptions, Queue } from "bullmq";
import Redis from "ioredis";
import { env } from "@/lib/env";

let systemQueue: Queue | undefined;

export async function enqueueSystemJob(name: string, data: Record<string, unknown>, opts?: JobsOptions) {
  systemQueue ??= new Queue("system", {
    connection: new Redis(env.REDIS_URL, { maxRetriesPerRequest: null }),
  });
  return systemQueue.add(name, data, opts);
}
