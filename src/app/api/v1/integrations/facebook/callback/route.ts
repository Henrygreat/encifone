import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireActiveMembership } from "@/core/tenancy";
import { env } from "@/lib/env";
import { discoverFacebookPages, facebookSettings } from "@/modules/growth/facebook-pages";
import { facebookSelectionCookie, facebookStateCookie, storeFacebookSelection, ticket, validateFacebookState } from "@/modules/growth/social-connections";

export async function GET(request: NextRequest) {
  const url = new URL("/growth/social/accounts", env.APP_URL);
  const failure = (status: string) => {
    url.searchParams.set("result", status);
    const response = NextResponse.redirect(url);
    response.cookies.delete(facebookStateCookie);
    return response;
  };
  try {
    const settings = facebookSettings();
    if (!settings) return failure("unavailable");
    const state = ticket.safeParse(request.nextUrl.searchParams.get("state")).data;
    if (!state || state !== request.cookies.get(facebookStateCookie)?.value) return failure("invalid");
    const acting = await requireActiveMembership();
    if (!await validateFacebookState(acting, state)) return failure("invalid");
    const code = z.string().min(1).max(4096).safeParse(request.nextUrl.searchParams.get("code")).data;
    if (!code) return failure("cancelled");
    const options = await discoverFacebookPages(settings, code);
    if (!options.pages.length) return failure("no-pages");
    const nonce = await storeFacebookSelection(acting, options);
    const response = NextResponse.redirect(url);
    response.cookies.delete(facebookStateCookie);
    response.cookies.set(facebookSelectionCookie, nonce, {
      httpOnly: true, sameSite: "lax", secure: url.protocol === "https:", path: "/", maxAge: 600,
    });
    return response;
  } catch {
    return failure("unavailable");
  }
}
