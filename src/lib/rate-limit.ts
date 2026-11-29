import { redis } from "@/lib/redis";
import { isIP } from "node:net";
import { createHash } from "node:crypto";

/**
 * A Redis fixed-window counter — docs/SECURITY.md's committed "Redis
 * token bucket" approach for auth/public-form/API throttling, built here
 * for the first time against the endpoints that actually need it this
 * session: the unauthenticated public contract/proposal sign endpoints
 * (abuse/availability risk — no session to already gate them) and the
 * AI-powered endpoints (each call costs real provider spend).
 *
 * Fails OPEN, not closed: if Redis itself is unreachable, the request is
 * allowed through rather than the app returning 500s for every request
 * because a non-critical dependency hiccupped — logged, not thrown.
 */
export class RateLimitError extends Error {
  constructor(public retryAfterSeconds: number, message = "Too many requests. Please try again shortly.") {
    super(message);
    this.name = "RateLimitError";
  }
}

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("The request cannot be processed right now.");
    this.name = "RateLimitUnavailableError";
  }
}

export function rateLimitIdentity(value: string) {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

const increment = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

export async function checkRateLimit(key: string, limit: number, windowSeconds: number, failClosed = false): Promise<void> {
  const redisKey = `ratelimit:${key}`;
  try {
    const [count, ttl] = await redis.eval(increment, 1, redisKey, windowSeconds) as [number, number];
    if (count > limit) {
      console.warn("[security]", { event: "rate_limit_exceeded", scope: key.split(":")[0] });
      throw new RateLimitError(ttl > 0 ? ttl : windowSeconds);
    }
  } catch (error) {
    if (error instanceof RateLimitError) throw error;
    if (failClosed) {
      console.warn("[security]", { event: "rate_limit_unavailable", scope: key.split(":")[0] });
      throw new RateLimitUnavailableError();
    }
    // Redis unreachable or another transient error — never let a
    // rate-limiter outage take down an otherwise-healthy endpoint.
    console.warn("[security]", { event: "rate_limit_fail_open", scope: key.split(":")[0] });
  }
}

/** The caller's best available identity for rate-limiting purposes —
 * prefer the authenticated user/org, fall back to IP for unauthenticated
 * public endpoints. Never the request body (which is untrusted input). */
export function clientIpFrom(request: { headers: Pick<Headers, "get"> }): string {
  // The edge must strip and replace this dedicated header. Never accept a
  // client-selected X-Forwarded-For chain as authoritative.
  const header = process.env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (header !== "x-kora-client-ip") return "unknown";
  const value = request.headers.get(header)?.trim() ?? "";
  return isIP(value) ? value : "unknown";
}
