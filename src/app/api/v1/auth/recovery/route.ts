import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAuthSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { parseJsonBody, errorResponse } from "@/lib/api";
import { checkRateLimit, clientIpFrom, rateLimitIdentity } from "@/lib/rate-limit";
import { completeStaffRecovery, requestStaffRecovery } from "@/modules/identity/recovery";

const inputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request-reset"), email: z.string().trim().max(254).email().toLowerCase() }),
  z.object({ action: z.literal("request-verification") }),
  z.object({ action: z.literal("verify"), token: z.string().regex(/^[a-f0-9]{64}$/) }),
  z.object({ action: z.literal("reset"), token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(8).max(72) }),
]);

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(env.APP_URL).origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    const source = clientIpFrom(request);
    await checkRateLimit(`staff-recovery:${source}`, 30, 300, true);
    const input = await parseJsonBody(request, inputSchema);
    if (input.action === "request-reset") {
      await checkRateLimit(`staff-reset-pair:${source}:${rateLimitIdentity(input.email)}`, 5, 600, true);
      await requestStaffRecovery("reset", input.email);
    } else if (input.action === "request-verification" || input.action === "verify") {
      const userId = (await getServerAuthSession())?.user?.id;
      if (!userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
      await checkRateLimit(`staff-email-verification:${userId}`, 8, 600, true);
      if (input.action === "request-verification") await requestStaffRecovery("verify", userId);
      else await completeStaffRecovery("verify", input.token, { userId });
    } else {
      await checkRateLimit(`staff-reset-token:${rateLimitIdentity(input.token)}`, 8, 300, true);
      await completeStaffRecovery("reset", input.token, { password: input.password });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
