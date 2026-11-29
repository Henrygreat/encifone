import NextAuth from "next-auth";
import { getToken } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { consumeLinkIntent, linkCookie } from "@/modules/identity/link-intent";
import { isIdentityProviderEnabled } from "@/config/identity-providers";

function handler(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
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
