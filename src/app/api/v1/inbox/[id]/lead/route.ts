import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/core/tenancy";
import { captureInboxLead } from "@/modules/inbox/service";
import { errorResponse } from "@/lib/api";
import { env } from "@/lib/env";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const acting = await requireActiveMembership();
    if (request.headers.get("origin") !== new URL(env.NEXTAUTH_URL ?? env.APP_URL).origin) {
      return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    }
    const { id } = await params;
    return NextResponse.json(await captureInboxLead(acting, id));
  } catch (error) {
    return errorResponse(error);
  }
}
