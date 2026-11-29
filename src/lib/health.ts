import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

const CHECK_TIMEOUT_MS = 3000;

async function status(check: () => Promise<unknown>): Promise<"ok" | "error"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      check().then(() => "ok" as const),
      new Promise<"error">((resolve) => { timer = setTimeout(() => resolve("error"), CHECK_TIMEOUT_MS); }),
    ]);
  } catch {
    return "error";
  } finally {
    clearTimeout(timer);
  }
}

export interface ReadinessResult {
  ready: boolean;
  checks: Record<"database" | "redis", "ok" | "error">;
}

/**
 * Bounded dependency checks for readiness — never hangs indefinitely on a
 * stalled connection, and never leaks connection strings/credentials in its
 * result (callers must only ever return this shape, not raw error objects,
 * from a public route).
 */
export async function checkReadiness(): Promise<ReadinessResult> {
  const [database, redisStatus] = await Promise.all([
    status(() => prisma.$queryRaw`SELECT 1`),
    status(() => redis.ping()),
  ]);
  return { ready: database === "ok" && redisStatus === "ok", checks: { database, redis: redisStatus } };
}
