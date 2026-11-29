import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/core/tenancy";
import { Capability, roleHasCapability } from "@/core/permissions";
import { errorResponse } from "@/lib/api";
import { listWorkforceDirectory } from "@/modules/workforce/service";

export async function GET() {
  try {
    const acting = await requireActiveMembership();
    const result = await listWorkforceDirectory(acting);
    return NextResponse.json({ members: result, canManage: roleHasCapability(acting.role, Capability.WORKFORCE_MANAGE) });
  } catch (error) {
    return errorResponse(error);
  }
}
