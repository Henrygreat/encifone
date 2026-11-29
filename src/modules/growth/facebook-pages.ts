import { createHmac } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";

const scopes = ["pages_show_list"];
export const facebookCallbackPath = "/api/v1/integrations/facebook/callback";
export const facebookPage = z.object({
  id: z.string().regex(/^\d{1,32}$/),
  name: z.string().min(1).max(300),
  access_token: z.string().min(1).max(4096),
  tasks: z.array(z.string()).max(50),
});

export function facebookSettings() {
  const id = process.env.FACEBOOK_PAGES_CLIENT_ID?.trim();
  const secret = process.env.FACEBOOK_PAGES_CLIENT_SECRET?.trim();
  const version = process.env.FACEBOOK_GRAPH_API_VERSION?.trim();
  if (process.env.FACEBOOK_PAGES_ENABLED !== "true" || !id || !/^\d+$/.test(id) || !secret || !version || !/^v\d+\.\d+$/.test(version)) return null;
  return { id, secret, version, callback: new URL(facebookCallbackPath, env.APP_URL).href };
}

type Settings = NonNullable<ReturnType<typeof facebookSettings>>;

export function facebookConsent(settings: Settings, state: string) {
  const url = new URL(`https://www.facebook.com/${settings.version}/dialog/oauth`);
  url.search = new URLSearchParams({ client_id: settings.id, redirect_uri: settings.callback, state,
    scope: scopes.join(","), response_type: "code" }).toString();
  return url;
}

async function graphJson(url: URL, options: RequestInit = {}) {
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000), ...options });
  if (!response.ok) throw new Error("Meta did not confirm the request.");
  return response.json() as Promise<unknown>;
}

export async function discoverFacebookPages(settings: Settings, code: string) {
  const base = `https://graph.facebook.com/${settings.version}`;
  const tokenUrl = new URL(base + "/oauth/access_token");
  tokenUrl.search = new URLSearchParams({
    client_id: settings.id, client_secret: settings.secret, redirect_uri: settings.callback, code,
  }).toString();
  const token = z.object({ access_token: z.string().min(1).max(4096), expires_in: z.number().int().positive().max(10_000_000) })
    .parse(await graphJson(tokenUrl));
  const accountsUrl = new URL(base + "/me/accounts");
  accountsUrl.search = new URLSearchParams({
    fields: "id,name,access_token,tasks", limit: "100",
    appsecret_proof: createHmac("sha256", settings.secret).update(token.access_token).digest("hex"),
  }).toString();
  const { data } = z.object({ data: z.array(facebookPage).max(100) }).parse(await graphJson(accountsUrl, {
    headers: { Authorization: `Bearer ${token.access_token}` },
  }));
  return { pages: data.filter((page) => page.tasks.includes("CREATE_CONTENT") || page.tasks.includes("MANAGE")),
    expiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString() };
}
