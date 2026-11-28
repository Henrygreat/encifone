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
import { getSocialDraft, listSocialDrafts, platforms, reviewSocialDraft, saveSocialDraft, socialDraft } from "@/modules/growth/social";

const route = "/growth/social";
const revision = z.coerce.number().int().nonnegative();

async function save(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().optional().parse(form.get("id") ?? undefined);
  const input = socialDraft.safeParse(Object.fromEntries(form));
  const destination = id ? `?draft=${id}&` : "?";
  if (!input.success) redirect(`${route}${destination}result=invalid`);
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

export default async function Social({ searchParams }: { searchParams: Promise<{ draft?: string; month?: string; result?: string }> }) {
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
  const from = `${month}-01`;
  const next = new Date(`${from}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const posts = await listSocialDrafts(acting, from, next.toISOString().slice(0, 10));
  const editable = roleHasCapability(acting.role, Capability.CRM_MANAGE) && !draft?.approvedAt;
  const canReview = roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Social media" description="Plan posts, approve copy and export it for manual publishing." />
    <form action={route} className="flex flex-wrap items-end gap-3">
      <Label className="grid gap-1">Planning month<Input type="month" name="month" defaultValue={month} /></Label>
      <Button variant="outline">Show month</Button>
    </form>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader><CardTitle>Monthly plan</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Link href={`?month=${month}`} className="text-sm underline">New draft</Link>
          {posts.length ? <ul className="divide-y">{posts.slice(0, 100).map((item) => <li key={item.id} className="space-y-1 py-2 text-sm">
            <Link href={`?month=${month}&draft=${item.id}`} className="break-words underline">{item.title}</Link>
            <p className="text-muted-foreground">{item.plannedDate} · {item.platform} · {item.approvedAt ? "Approved for export" : "Draft"}</p>
          </li>)}</ul> : <p className="text-sm text-muted-foreground">No drafts planned for this month.</p>}
          {posts.length > 100 && <p className="text-sm text-muted-foreground">Showing the first 100 drafts.</p>}
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader><CardTitle className="break-words">{draft?.title ?? "Post composer"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {query.result && <p role="alert" className="text-sm text-destructive">{query.result === "invalid" ? "Check the post fields and planning date." : "The draft changed. Review the latest version."}</p>}
          {editable ? <form key={draft?.id ?? "new"} action={save} className="space-y-3">
            {draft && <><input type="hidden" name="id" value={draft.id} /><input type="hidden" name="revision" value={draft.revision} /></>}
            <Label className="grid gap-1">Title<Input name="title" defaultValue={draft?.title} required maxLength={100} /></Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1"><Label htmlFor="social-platform">Platform</Label>
                <select id="social-platform" name="platform" defaultValue={draft?.platform} className="h-9 rounded-md border bg-background px-2">
                  {platforms.map((platform) => <option key={platform}>{platform}</option>)}
                </select>
              </div>
              <Label className="grid gap-1">Planned date<Input type="date" name="plannedDate" defaultValue={draft?.plannedDate ?? from} required /></Label>
            </div>
            <Label className="grid gap-1">Post copy<textarea name="body" defaultValue={draft?.body} required maxLength={5000} rows={6} className="rounded-md border bg-background p-2 text-sm" /></Label>
            <Button>Save draft</Button>
          </form> : draft && <p className="whitespace-pre-wrap break-words rounded-md border p-3 text-sm">{draft.body}</p>}
          {draft && canReview && <form action={review}>
            <input type="hidden" name="id" value={draft.id} /><input type="hidden" name="revision" value={draft.revision} />
            <Button variant="outline" name="action" value={draft.approvedAt ? "reopen" : "approve"}>{draft.approvedAt ? "Reopen draft" : "Approve for export"}</Button>
          </form>}
          {draft?.approvedAt && <a href={`data:text/plain;charset=utf-8,${encodeURIComponent(draft.body)}`} download="social-post.txt" className="inline-block text-sm underline">Download post copy</a>}
          <p className="text-sm text-muted-foreground">Planned dates organise drafts. Posts are published manually.</p>
        </CardContent>
      </Card>
    </div>
  </div>;
}
