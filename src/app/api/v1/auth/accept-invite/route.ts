import { NextResponse } from "next/server";
import { acceptInvite } from "@/modules/identity/service";
import { acceptInviteSchema } from "@/modules/identity/schemas";
import { parseJsonBody, errorResponse } from "@/lib/api";
import { getServerAuthSession } from "@/lib/auth";
import { checkRateLimit, clientIpFrom, rateLimitIdentity } from "@/lib/rate-limit";
import { env } from "@/lib/env";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(env.APP_URL).origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    await checkRateLimit(`staff-invite-accept:${clientIpFrom(request)}`, 30, 300, true);
    const input = await parseJsonBody(request, acceptInviteSchema);
    const session = await getServerAuthSession();
    await checkRateLimit(`staff-invite-token:${rateLimitIdentity(input.token)}`, 8, 300, true);
    await acceptInvite(input, session?.user?.id);
    return NextResponse.json({ accepted: true }, { status: 200 });
  } catch (error) {
    return errorResponse(error);
  }
}
