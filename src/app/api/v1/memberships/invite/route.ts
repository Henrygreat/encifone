import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/core/tenancy";
import { inviteMember, revokeStaffInvite } from "@/modules/identity/service";
import { z } from "zod";
import { checkRateLimit } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { inviteMemberSchema } from "@/modules/identity/schemas";
import { parseJsonBody, errorResponse } from "@/lib/api";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(env.APP_URL).origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    const acting = await requireActiveMembership();
    await checkRateLimit(`staff-invite-send:${acting.organisationId}:${acting.userId}`, 20, 600, true);
    const input = await parseJsonBody(request, inviteMemberSchema);
    const result = await inviteMember(acting, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(env.APP_URL).origin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    const acting = await requireActiveMembership();
    const { id } = await parseJsonBody(request, z.object({ id: z.cuid() }));
    await revokeStaffInvite(acting, id);
    return NextResponse.json({ revoked: true });
  } catch (error) {
    return errorResponse(error);
  }
}
