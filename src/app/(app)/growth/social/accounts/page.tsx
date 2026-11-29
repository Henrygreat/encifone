import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { checkRateLimit } from "@/lib/rate-limit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { facebookConsent, facebookSettings } from "@/modules/growth/facebook-pages";
import { connectFacebookPage, disconnectSocialAccount, facebookSelectionCookie, facebookStateCookie,
  issueFacebookState, listDiscoveredPages, listSocialAccounts, ticket } from "@/modules/growth/social-connections";

const path = "/growth/social/accounts";

async function connect() {
  "use server";
  const acting = await requireActiveMembership();
  const settings = facebookSettings();
  if (!settings) redirect(path + "?result=unavailable");
  await checkRateLimit(`social:connect:${acting.userId}`, 6, 600, true);
  const state = await issueFacebookState(acting);
  (await cookies()).set(facebookStateCookie, state, {
    httpOnly: true, sameSite: "lax", secure: settings.callback.startsWith("https:"), path: "/", maxAge: 600,
  });
  redirect(facebookConsent(settings, state).href);
}

async function select(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const jar = await cookies();
  const pending = ticket.safeParse(jar.get(facebookSelectionCookie)?.value).data;
  const pageId = z.string().regex(/^\d{1,32}$/).safeParse(form.get("pageId")).data;
  if (!facebookSettings() || !pending || !pageId || !await connectFacebookPage(acting, pending, pageId)) redirect(path + "?result=invalid");
  jar.delete(facebookSelectionCookie);
  redirect(path + "?result=connected");
}

async function disconnect(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().parse(form.get("id"));
  const removed = await disconnectSocialAccount(acting, id);
  redirect(path + (removed ? "?result=disconnected" : "?result=invalid"));
}

const messages: Record<string, string> = {
  unavailable: "A connection could not be completed. Check the deployment settings or try again.",
  invalid: "The connection attempt expired or changed. Start again.",
  cancelled: "The connection was cancelled or consent was declined.",
  "no-pages": "Meta did not return a Page you have access to publish to.",
  connected: "Facebook Page connection stored.",
  disconnected: "The local connection and its stored token were removed.",
};

export default async function SocialAccounts({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS)) notFound();
  const { result } = await searchParams;
  const pending = ticket.safeParse((await cookies()).get(facebookSelectionCookie)?.value).data;
  const settings = facebookSettings();
  const [accounts, choices] = await Promise.all([
    listSocialAccounts(acting), settings && pending ? listDiscoveredPages(acting, pending) : [],
  ]);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Connected social accounts" description="Manage organisation accounts authorised for social media."
      actions={<Button asChild variant="outline"><Link href="/growth/social">Content calendar</Link></Button>} />
    {result && messages[result] && <p role="status" className="text-sm">{messages[result]}</p>}
    <Card>
      <CardHeader><CardTitle>Facebook Pages</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Connect a Page you manage. Publishing requires the additional permissions requested when Facebook publishing is enabled.</p>
        {settings ? <form action={connect}><Button type="submit">Connect or reconnect Facebook</Button></form>
          : <p className="text-sm">Not configured. A platform operator must enable the Meta app.</p>}
        {choices.length > 0 && <form action={select} className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-sm">Authorised Page
            <select name="pageId" required className="rounded-md border bg-background p-2">
              {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
            </select>
          </label>
          <Button type="submit">Save Page connection</Button>
        </form>}
      </CardContent>
    </Card>
    {!accounts.length && <p className="text-sm text-muted-foreground">No social accounts have been connected.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {accounts.map((account) => <Card key={account.id}>
        <CardHeader><CardTitle className="break-words">{account.label}</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>{account.disabledAt ? "Disconnected" : !settings ? "Disabled" : account.expiresAt <= new Date() ? "Reconnection required" : "Connected"}</p>
          <p>Last connected <time dateTime={account.connectedAt.toISOString()}>{account.connectedAt.toISOString().slice(0, 10)}</time></p>
          <p>Publishing permission: {account.canPublish ? "Granted at last connection" : "Requires reauthorisation"}</p>
          {!account.disabledAt && <form action={disconnect}>
            <input type="hidden" name="id" value={account.id} />
            <Button type="submit" variant="outline">Disconnect locally</Button>
          </form>}
        </CardContent>
      </Card>)}
    </div>
  </div>;
}
