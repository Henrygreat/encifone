import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import type { ZodSchema } from "zod";
import { ForbiddenError } from "@/core/permissions";
import { NoActiveOrganisationError, UnauthenticatedError } from "@/core/tenancy";
import { RateLimitError, RateLimitUnavailableError } from "@/lib/rate-limit";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { randomUUID } from "node:crypto";

export { NotFoundError, ValidationError } from "@/lib/api-errors";

export async function parseJsonBody<T>(request: Request, schema: ZodSchema<T>): Promise<T> {
  const body = await request.json().catch(() => null);
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }
  return result.data;
}

/** Same validation contract as `parseJsonBody`, for GET list/search endpoints
 * whose input is query-string parameters rather than a JSON body. */
export function parseQuery<T>(request: Request, schema: ZodSchema<T>): T {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const result = schema.safeParse(params);
  if (!result.success) {
    throw new ValidationError(result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }
  return result.data;
}

/** Maps known domain errors to the right HTTP status instead of a blanket 500. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2021", "P2022"].includes(error.code)) {
    console.error("[api] Database schema is incompatible with this release.", { code: error.code });
    return NextResponse.json({ error: "The database is temporarily unavailable." }, { status: 503 });
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message, issues: error.issues }, { status: 400 });
  }
  if (error instanceof UnauthenticatedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ForbiddenError || error instanceof NoActiveOrganisationError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof RateLimitError) {
    return NextResponse.json(
      { error: error.message },
      { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } }
    );
  }
  if (error instanceof RateLimitUnavailableError) {
    return NextResponse.json({ error: error.message }, { status: 503, headers: { "Retry-After": "30" } });
  }
  const reference = randomUUID();
  console.error("[api]", { event: "unexpected_error", reference,
    ...(error instanceof Prisma.PrismaClientKnownRequestError ? { code: error.code } : {}) });
  return NextResponse.json({ error: "The request could not be processed.", reference }, { status: 500 });
}
