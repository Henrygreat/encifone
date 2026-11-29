import { NextResponse } from "next/server";
import { registerOwner } from "@/modules/identity/service";
import { registerSchema } from "@/modules/identity/schemas";
import { parseJsonBody, errorResponse } from "@/lib/api";
import { checkRateLimit, clientIpFrom, rateLimitIdentity } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const source = clientIpFrom(request);
    await checkRateLimit(`staff-register:${source}`, 25, 300, true);
    const input = await parseJsonBody(request, registerSchema);
    await checkRateLimit(`staff-register-pair:${source}:${rateLimitIdentity(input.email)}`, 5, 600, true);
    const result = await registerOwner(input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
