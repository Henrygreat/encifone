import { createHmac } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";

const publishingScopes = ["pages_manage_posts", "pages_read_engagement"];
export function facebookPublishingEnabled() {
  return process.env.FACEBOOK_PUBLISHING_ENABLED === "true";
}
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
    scope: ["pages_show_list", ...(facebookPublishingEnabled() ? publishingScopes : [])].join(","), response_type: "code" }).toString();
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
  let canPublish = false;
  if (facebookPublishingEnabled()) {
    const permissions = new URL(base + "/me/permissions");
    permissions.searchParams.set("appsecret_proof", accountsUrl.searchParams.get("appsecret_proof")!);
    const grants = z.object({ data: z.array(z.object({ permission: z.string(), status: z.string() })) })
      .parse(await graphJson(permissions, { headers: { Authorization: `Bearer ${token.access_token}` } }));
    canPublish = publishingScopes.every((scope) => grants.data.some((grant) => grant.permission === scope && grant.status === "granted"));
  }
  return { pages: data.filter((page) => page.tasks.includes("CREATE_CONTENT") || page.tasks.includes("MANAGE")), canPublish,
    expiresAt: new Date(Date.now() + token.expires_in * 1000).toISOString() };
}

export async function publishFacebookText(settings: Settings, pageId: string, token: string, message: string) {
  const id = z.string().regex(/^\d{1,32}$/).parse(pageId);
  try {
    const response = await fetch(`https://graph.facebook.com/${settings.version}/${id}/feed`, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}` },
      body: new URLSearchParams({ message, appsecret_proof: createHmac("sha256", settings.secret).update(token).digest("hex") }),
    });
    if (response.ok) {
      const confirmed = z.object({ id: z.string().regex(/^\d{1,32}(?:_\d{1,32})?$/) }).safeParse(await response.json());
      if (confirmed.success) return { status: "PUBLISHED" as const, externalId: confirmed.data.id };
    } else if ([400, 401, 403, 404].includes(response.status)) {
      const rejected = z.object({ error: z.object({ code: z.number() }) }).safeParse(await response.json());
      if (rejected.success) return { status: "FAILED" as const, failure: `Meta rejected the post (code ${rejected.data.error.code}).` };
    }
  } catch {
    // Transport and parsing errors do not establish whether the post exists.
  }
  return { status: "UNKNOWN" as const, failure: "Meta did not confirm the outcome. Check the Page before taking further action." };
}
