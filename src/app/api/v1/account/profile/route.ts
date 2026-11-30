import { NextResponse } from "next/server";
import { getServerAuthSession } from "@/lib/auth";
import { errorResponse, parseJsonBody } from "@/lib/api";
import { env } from "@/lib/env";
import { personalProfileSchema, savePersonalProfile } from "@/modules/identity/profile";

export async function PATCH(request: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) return NextResponse.json({ error: "Sign in to update your profile." }, { status: 401 });
    if (request.headers.get("origin") !== new URL(env.NEXTAUTH_URL ?? env.APP_URL).origin) {
      return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    }
    const input = await parseJsonBody(request, personalProfileSchema);
    return NextResponse.json(await savePersonalProfile(session.user.id, input));
  } catch (error) {
    return errorResponse(error);
  }
}
