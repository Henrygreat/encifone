import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { getSocialDraft, listSocialDrafts, platforms, reviewSocialDraft, saveSocialDraft, socialDate, socialDraft } from "@/modules/growth/social";
import { SocialCalendar } from "./calendar";
import { generateContent } from "@/modules/growth/studio";
import { RateLimitError } from "@/lib/rate-limit";
import { cancelSocialDelivery, readSocialDeliveries, scheduleSocialDelivery } from "@/modules/growth/social-delivery";
import { listSocialAccounts } from "@/modules/growth/social-connections";
import { facebookPublishingEnabled, facebookSettings } from "@/modules/growth/facebook-pages";

const route = "/growth/social";
const revision = z.coerce.number().int().nonnegative();

async function schedule(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().parse(form.get("id"));
  const destination = `${route}?draft=${id}&result=`;
  const accounts = z.array(z.cuid()).min(1).max(20).safeParse(form.getAll("account"));
  const datetime = String(form.get("scheduledAt") ?? "");
  const at = datetime ? z.iso.datetime().safeParse(datetime + ":00Z").data : new Date().toISOString();
  if (!at || !accounts.success || (datetime && new Date(at) <= new Date())) redirect(destination + "delivery-invalid");
  let count: number;
  try {
    count = await scheduleSocialDelivery(acting, id, revision.parse(form.get("revision")), accounts.data, new Date(at));
  } catch (error) {
    if (error instanceof ValidationError) redirect(destination + "delivery-invalid");
    throw error;
  }
  redirect(destination + (count ? "queued" : "already-queued"));
}

async function cancelDelivery(form: FormData) {
  "use server";
  const id = z.cuid().parse(form.get("id"));
  const done = await cancelSocialDelivery(await requireActiveMembership(), id, z.cuid().parse(form.get("delivery")));
  redirect(`${route}?draft=${id}&result=${done ? "cancelled" : "delivery-invalid"}`);
}

async function generateSocial(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const input = z.object({
    title: z.string().trim().min(1).max(100),
    platform: z.enum(platforms),
    task: z.enum(["Caption and hashtags", "Rewrite for platform", "Translate copy", "Weekly plan", "Monthly plan", "Improve copy and call to action"]),
    brief: z.string().trim().min(1).max(1750),
  }).safeParse(Object.fromEntries(form));
  const destination = route + "?compose=1&result=";
  if (!input.success) redirect(destination + "invalid");
  const { title, task, brief, platform } = input.data;
  let id;
  try {
    id = await generateContent(acting, {
      title,
      kind: task.endsWith("plan") ? "Content calendar" : "Social post",
      text: JSON.stringify({ task, platform, brief }),
    });
  } catch (error) {
    if (error instanceof RateLimitError) redirect(destination + "limited");
    if (error instanceof z.ZodError) redirect(destination + "invalid");
    throw error;
  }
  redirect(id ? `/growth/studio?draft=${id}` : destination + "unavailable");
}

async function save(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().optional().parse(form.get("id") ?? undefined);
  const input = socialDraft.safeParse(Object.fromEntries(form));
  const destination = id ? `?draft=${id}&` : "?";
  if (!input.success) redirect(`${route}${destination}compose=1&result=invalid`);
  let saved: string;
  try {
    saved = await saveSocialDraft(acting, input.data, id ? { id, revision: revision.parse(form.get("revision")) } : undefined);
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}${destination}result=changed`);
    throw error;
  }
  redirect(`${route}?draft=${saved}&month=${input.data.plannedDate.slice(0, 7)}`);
}

async function review(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().parse(form.get("id"));
  const action = z.enum(["approve", "reopen"]).parse(form.get("action"));
  try {
    await reviewSocialDraft(acting, id, revision.parse(form.get("revision")), action === "approve");
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?draft=${id}&result=changed`);
    throw error;
  }
  redirect(`${route}?draft=${id}`);
}

async function move(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().parse(form.get("id"));
  const plannedDate = socialDate.parse(form.get("plannedDate"));
  const current = await getSocialDraft(acting, id);
  const destination = `${route}?date=${plannedDate}`;
  try {
    await saveSocialDraft(acting, socialDraft.parse({ ...current, plannedDate }), { id, revision: revision.parse(form.get("revision")) });
  } catch (error) {
    if (error instanceof ValidationError) redirect(destination + "&result=changed");
    throw error;
  }
  redirect(destination);
}

export default async function Social({ searchParams }: { searchParams: Promise<{ draft?: string; month?: string; date?: string; view?: string; platform?: string; compose?: string; result?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const id = z.cuid().safeParse(query.draft).data;
  const draft = id ? await getSocialDraft(acting, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }) : null;
  const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/).safeParse(query.month).data
    ?? draft?.plannedDate.slice(0, 7) ?? new Date().toISOString().slice(0, 7);
  const anchor = socialDate.safeParse(query.date).data ?? draft?.plannedDate ?? (query.month ? month + "-01" : new Date().toISOString().slice(0, 10));
  const view = z.enum(["month", "week", "day"]).catch("month").parse(query.view);
  const selectedPlatform = z.enum(platforms).safeParse(query.platform).data ?? "";
  const start = new Date((view === "month" ? anchor.slice(0, 7) + "-01" : anchor) + "T00:00:00Z");
  if (view === "week") start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  const next = new Date(start);
  if (view === "month") next.setUTCMonth(next.getUTCMonth() + 1);
  else next.setUTCDate(next.getUTCDate() + (view === "week" ? 7 : 1));
  const dates: string[] = [];
  for (const cursor = new Date(start); cursor < next; cursor.setUTCDate(cursor.getUTCDate() + 1)) dates.push(cursor.toISOString().slice(0, 10));
  const posts = await listSocialDrafts(acting, dates[0], next.toISOString().slice(0, 10), selectedPlatform || undefined);
  const visible = posts.slice(0, 100);
  const approved = visible.filter((post) => post.approvedAt).length;
  const canEdit = roleHasCapability(acting.role, Capability.CRM_MANAGE);
  const editable = canEdit && !draft?.approvedAt;
  const calendarUrl = `?date=${anchor}&view=${view}&platform=${encodeURIComponent(selectedPlatform)}`;
  const canReview = roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS);
  const canSchedule = Boolean(draft?.approvedAt && draft.platform === "Facebook Pages" && canReview && facebookPublishingEnabled() && facebookSettings());
  const [deliveries, allAccounts] = await Promise.all([
    draft ? readSocialDeliveries(acting, draft.id) : [],
    canSchedule ? listSocialAccounts(acting) : [],
  ]);
  const accounts = allAccounts.filter((account) => account.canPublish && !account.disabledAt && account.expiresAt > new Date());
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Social media" description="Plan content, approve posts and manage publication."
      actions={<>
        {roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS) && <Button asChild variant="outline"><Link href="/growth/social/accounts">Connected accounts</Link></Button>}
        {canEdit && <Button asChild><Link href={calendarUrl + "&compose=1"}>Compose post</Link></Button>}
      </>} />
    <div className="grid gap-3 sm:grid-cols-3">
      {[["Planned posts shown", visible.length], ["Drafts shown", visible.length - approved], ["Approved for export", approved]].map(([label, value]) =>
        <Card key={label}><CardHeader><CardTitle>{label}</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{value}</CardContent></Card>)}
    </div>
    <form action={route} className="flex flex-wrap items-end gap-3">
      <Label className="grid gap-1">Planning date<Input type="date" name="date" defaultValue={anchor} required /></Label>
      <label className="grid gap-1 text-sm">View<select name="view" defaultValue={view} className="h-9 rounded-md border bg-background px-2">
        <option value="month">Month</option><option value="week">Week</option><option value="day">Day</option>
      </select></label>
      <label className="grid gap-1 text-sm">Platform<select name="platform" defaultValue={selectedPlatform} className="h-9 rounded-md border bg-background px-2">
        <option value="">All platforms</option>{platforms.map((platform) => <option key={platform}>{platform}</option>)}
      </select></label>
      <Button variant="outline">Apply calendar filters</Button>
      <Button asChild variant="outline"><a href={`/api/v1/growth/social/export?date=${anchor}&platform=${encodeURIComponent(selectedPlatform)}`}>Export month CSV</a></Button>
    </form>
    {query.result === "changed" && !draft && <p role="alert">The draft changed. Review the latest version.</p>}
    <div className="grid gap-4">
      <Card className="min-w-0">
        <CardHeader><CardTitle>Content calendar</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <SocialCalendar dates={dates} posts={visible.map((post) => ({
            id: post.id, title: post.title, platform: post.platform, plannedDate: post.plannedDate, approved: !!post.approvedAt, revision: post.revision,
          }))} composeUrl={calendarUrl} canEdit={canEdit} move={move} />
          {posts.length > 100 && <p className="text-sm text-muted-foreground">Showing the first 100 drafts.</p>}
        </CardContent>
      </Card>
      {(draft || (editable && query.compose === "1")) && <Card className="min-w-0">
        <CardHeader><CardTitle className="break-words">{draft?.title ?? "Post composer"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {query.result && <p role="status" className="text-sm">{({
            invalid: "Check the draft fields and try again.",
            unavailable: "AI generation is unavailable for this workspace.",
            limited: "Generation limit reached. Try again later.",
            changed: "The draft changed. Review the latest version.",
            queued: "Delivery queued. Check the publishing history for confirmation.",
            "already-queued": "These destinations already have delivery records for this draft.",
            cancelled: "Scheduled delivery cancelled.",
            "delivery-invalid": "Check the approved draft, Page permissions, token expiry, and publication time.",
          } as Record<string, string>)[query.result]}</p>}
          {editable ? <form key={draft?.id ?? "new"} action={save} className="space-y-3">
            {draft && <><input type="hidden" name="id" value={draft.id} /><input type="hidden" name="revision" value={draft.revision} /></>}
            <Label className="grid gap-1">Title<Input name="title" defaultValue={draft?.title} required maxLength={100} /></Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1"><Label htmlFor="social-platform">Platform</Label>
                <select id="social-platform" name="platform" defaultValue={draft?.platform} className="h-9 rounded-md border bg-background px-2">
                  {platforms.map((platform) => <option key={platform}>{platform}</option>)}
                </select>
              </div>
              <Label className="grid gap-1">Planned date<Input type="date" name="plannedDate" defaultValue={draft?.plannedDate ?? anchor} required /></Label>
            </div>
            <Label className="grid gap-1">Post copy<textarea name="body" defaultValue={draft?.body} required maxLength={5000} rows={6} className="rounded-md border bg-background p-2 text-sm" /></Label>
            <Button>Save draft</Button>
          </form> : draft && <p className="whitespace-pre-wrap break-words rounded-md border p-3 text-sm">{draft.body}</p>}
          {draft && canReview && <form action={review}>
            <input type="hidden" name="id" value={draft.id} /><input type="hidden" name="revision" value={draft.revision} />
            <Button variant="outline" name="action" value={draft.approvedAt ? "reopen" : "approve"}>{draft.approvedAt ? "Reopen draft" : "Approve for export"}</Button>
          </form>}
          {draft?.approvedAt && <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(draft.body)}`} download="social-post.txt" className="inline-block text-sm underline">Download post copy</a>}
          {canSchedule && draft && (accounts.length ? <form action={schedule} className="grid gap-3 border-t pt-3">
            <input type="hidden" name="id" value={draft.id} /><input type="hidden" name="revision" value={draft.revision} />
            <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">Facebook Page destinations</legend>
              {accounts.map((account) => <Label key={account.id}><input name="account" type="checkbox" value={account.id} /> {account.label}</Label>)}
            </fieldset>
            <Label className="grid gap-1">Publish at (UTC, optional)<Input name="scheduledAt" type="datetime-local" /></Label>
            <p className="text-sm text-muted-foreground">Leave the time blank to queue immediate delivery.</p>
            <div><Button type="submit">Queue Facebook publication</Button></div>
          </form> : <p className="text-sm"><Link className="underline" href="/growth/social/accounts">Reconnect a Facebook Page with publishing permission</Link> to queue a post.</p>)}
          {!!deliveries.length && draft && <section className="space-y-2 border-t pt-3">
            <h3 className="font-medium">Publishing history</h3>
            {deliveries.map((delivery) => <div key={delivery.id} className="grid gap-1 rounded border p-2 text-sm">
              <p className="break-words font-medium">{delivery.account.label} · {delivery.status.toLowerCase()}</p>
              <p>{delivery.scheduledAt.toISOString().slice(0, 16).replace("T", " ")} UTC</p>
              {delivery.externalId && <a className="underline" href={`https://www.facebook.com/${encodeURIComponent(delivery.externalId)}`}>View Facebook post</a>}
              {delivery.failure && <p>{delivery.failure}</p>}
              {canReview && delivery.status === "SCHEDULED" && <form action={cancelDelivery}>
                <input type="hidden" name="id" value={draft.id} /><input type="hidden" name="delivery" value={delivery.id} />
                <Button variant="outline" type="submit">Cancel scheduled delivery</Button>
              </form>}
            </div>)}
          </section>}
          <p className="text-sm text-muted-foreground">Calendar dates organise drafts. Queue publication separately or use manual export.</p>
        </CardContent>
      </Card>}
      {canEdit && query.compose === "1" && !draft && <Card>
        <CardHeader><CardTitle>Draft with Kora AI</CardTitle></CardHeader>
        <CardContent>
          <form action={generateSocial} className="grid gap-3 sm:grid-cols-2">
            <Label className="grid gap-1">Draft title<Input name="title" maxLength={100} required /></Label>
            <label className="grid gap-1 text-sm">Target platform<select name="platform" className="h-9 rounded-md border bg-background px-2">
              {platforms.map((platform) => <option key={platform}>{platform}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm">Task<select name="task" className="h-9 rounded-md border bg-background px-2">
              {["Caption and hashtags", "Rewrite for platform", "Translate copy", "Weekly plan", "Monthly plan", "Improve copy and call to action"].map((task) => <option key={task}>{task}</option>)}
            </select></label>
            <Label className="grid gap-1 sm:col-span-2">Brief<textarea name="brief" required maxLength={1750} rows={4} className="rounded-md border bg-background p-2 text-sm" /></Label>
            <div className="sm:col-span-2"><Button variant="outline">Generate Content Studio draft</Button></div>
          </form>
        </CardContent>
      </Card>}
    </div>
  </div>;
}
