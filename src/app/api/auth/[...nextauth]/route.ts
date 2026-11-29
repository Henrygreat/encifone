import NextAuth from "next-auth";
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { consumeLinkIntent, linkCookie } from "@/modules/identity/link-intent";
import { isIdentityProviderEnabled } from "@/config/identity-providers";
import { checkRateLimit, clientIpFrom, rateLimitIdentity } from "@/lib/rate-limit";
import { errorResponse } from "@/lib/api";
import { currentStaffSession } from "@/modules/identity/recovery";
import { env } from "@/lib/env";

async function handler(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  const [action, provider] = (await context.params).nextauth;
  if (request.method === "POST" && action === "callback" && provider === "credentials") {
    try {
      const source = clientIpFrom(request);
      await checkRateLimit(`staff-login:${source}`, 50, 300, true);
      if (Number(request.headers.get("content-length")) > 8192) {
        return NextResponse.json({ url: new URL("/login?error=InvalidInput", env.APP_URL).href }, { status: 413 });
      }
      const copy = request.clone();
      const contentType = request.headers.get("content-type")?.split(";")[0].trim();
      const email = contentType === "application/json"
        ? (await copy.json().catch(() => null))?.email
        : (await copy.formData().catch(() => null))?.get("email");
      if (typeof email === "string" && email.length <= 254) {
        await checkRateLimit(`staff-login-pair:${source}:${rateLimitIdentity(email)}`, 8, 300, true);
      }
    } catch (error) {
      const response = errorResponse(error);
      const code = response.status === 429 ? "RateLimited" : "TemporarilyUnavailable";
      const retryAfter = response.headers.get("Retry-After");
      return NextResponse.json({ url: new URL(`/login?error=${code}`, env.APP_URL).href }, {
        status: response.status,
        ...(retryAfter ? { headers: { "Retry-After": retryAfter } } : {}),
      });
    }
  }
  return NextAuth(request, context, {
    ...authOptions,
    callbacks: {
      ...authOptions.callbacks,
      async signIn(input) {
        const { account, profile } = input;
        if (account?.type !== "oauth") return authOptions.callbacks!.signIn!(input);
        const cookieRequest = new NextRequest(request.url, { headers: { cookie: request.headers.get("cookie") ?? "" } });
        const session = await getToken({ req: cookieRequest, secret: authOptions.secret });
        if (!session?.sub) return authOptions.callbacks!.signIn!(input);
        if (!await currentStaffSession(session.sub, session.authVersion)) return false;
        // NextAuth links an unrecognised OAuth identity when a session is present.
        // Permit that only after the provider callback and a reauthenticated intent.
        if (!isIdentityProviderEnabled(account.provider)) return false;
        const claims = profile as { email_verified?: boolean; tid?: string } | undefined;
        if (account.provider === "google" && claims?.email_verified !== true) return false;
        if (account.provider === "azure-ad" && claims?.tid !== process.env.MICROSOFT_IDENTITY_TENANT_ID) return false;
        return consumeLinkIntent(request.cookies.get(linkCookie)?.value, session.sub, account.provider);
      },
    },
  });
}

export { handler as GET, handler as POST };
