import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerAuthSession } from "@/lib/auth";
import { errorResponse, parseJsonBody } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/core/audit";
import { isIdentityProviderEnabled } from "@/config/identity-providers";
import { issueLinkIntent, linkCookie, linkLifetime } from "@/modules/identity/link-intent";

const change = z.discriminatedUnion("action", [
  z.object({ action: z.literal("link"), provider: z.enum(["google", "azure-ad", "github"]), password: z.string().min(1).max(200) }),
  z.object({ action: z.literal("unlink"), id: z.cuid(), password: z.string().min(1).max(200) }),
]);

export async function POST(request: Request) {
  try {
    const session = await getServerAuthSession();
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Sign in to change sign-in methods." }, { status: 401 });
    const trustedOrigin = new URL(process.env.NEXTAUTH_URL!).origin;
    if (request.headers.get("origin") !== trustedOrigin) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    await checkRateLimit(`identity-method-change:${userId}`, 6, 300, true);
    const input = await parseJsonBody(request, change);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user?.passwordHash || !await bcrypt.compare(input.password, user.passwordHash)) {
      return NextResponse.json({ error: "Current password verification failed." }, { status: 403 });
    }
    const response = NextResponse.json({ ok: true });
    if (input.action === "link") {
      if (!isIdentityProviderEnabled(input.provider)) return NextResponse.json({ error: "Provider is unavailable." }, { status: 400 });
      const intent = await issueLinkIntent(userId, input.provider);
      response.cookies.set(linkCookie, intent, {
        httpOnly: true, sameSite: "lax", secure: trustedOrigin.startsWith("https:"), path: "/api/auth/callback", maxAge: linkLifetime,
      });
    } else {
      const removed = await prisma.$transaction(async (tx) => {
        const { count } = await tx.account.deleteMany({ where: { id: input.id, userId, type: "oauth", user: { passwordHash: user.passwordHash } } });
        if (count) await writeAuditLog({ organisationId: null, actorUserId: userId, action: "identity.provider_unlinked", resourceType: "Account", resourceId: input.id }, tx);
        return count;
      });
      if (!removed) return NextResponse.json({ error: "Sign-in method could not be removed." }, { status: 404 });
    }
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
