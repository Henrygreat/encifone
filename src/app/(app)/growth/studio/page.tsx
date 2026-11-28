import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui/page-header";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveMembership } from "@/core/tenancy";
import { Capability, roleHasCapability } from "@/core/permissions";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { RateLimitError } from "@/lib/rate-limit";
import { contentInput, contentKinds, generateContent, getContentDraft, loadStudio, reviewContent, saveContent, saveVoice, voiceGuidelines } from "@/modules/growth/studio";

const route = "/growth/studio";
const revision = z.coerce.number().int().nonnegative();
const textarea = "min-w-0 rounded-md border bg-background p-2 text-sm";

async function author(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().optional().parse(form.get("id") ?? undefined);
  const input = contentInput.safeParse(Object.fromEntries(form));
  const prefix = id ? `${route}?draft=${id}&` : `${route}?`;
  const generate = !id && form.get("action") === "generate";
  if (!input.success || (generate && input.data.text.length > 2000)) redirect(`${prefix}result=invalid`);
  let saved: string | null;
  try {
    saved = generate
      ? await generateContent(acting, input.data)
      : await saveContent(acting, input.data, id ? { id, revision: revision.parse(form.get("revision")) } : undefined);
  } catch (error) {
    if (error instanceof RateLimitError) redirect(`${prefix}result=limited`);
    if (error instanceof ValidationError) redirect(`${prefix}result=changed`);
    throw error;
  }
  redirect(saved ? `${route}?draft=${saved}` : `${prefix}result=unavailable`);
}

async function updateVoice(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  await saveVoice(acting, voiceGuidelines.parse(form.get("guidelines")));
  redirect(`${route}?result=voice_saved`);
}

async function review(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().parse(form.get("id"));
  try {
    await reviewContent(acting, id, revision.parse(form.get("revision")), z.enum(["approve", "reopen"]).parse(form.get("action")) === "approve");
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?draft=${id}&result=changed`);
    throw error;
  }
  redirect(`${route}?draft=${id}`);
}

export default async function Studio({ searchParams }: { searchParams: Promise<{ draft?: string; page?: string; result?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const page = z.coerce.number().int().min(1).max(1000).catch(1).parse(query.page);
  const id = z.cuid().safeParse(query.draft).data;
  const [{ drafts, guidelines, usage }, draft] = await Promise.all([
    loadStudio(acting, page),
    id ? getContentDraft(acting, id).catch((error) => {
      if (error instanceof NotFoundError) notFound();
      throw error;
    }) : null,
  ]);
  const editable = roleHasCapability(acting.role, Capability.CRM_MANAGE) && !draft?.approvedAt;
  const canReview = roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS);
  const messages = { unavailable: "AI returned no draft. Check the organisation’s AI configuration, or write the draft manually.",
    invalid: "Check the title and text limits. AI briefs may contain up to 2,000 characters.",
    limited: "Too many generation requests. Try again in a few minutes.", changed: "The draft changed. Review the current version.",
    voice_saved: "Brand voice saved." } as const;
  const message = query.result && Object.hasOwn(messages, query.result) ? messages[query.result as keyof typeof messages] : null;
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Content Studio" description="Create drafts with your brand voice and review them before reuse." />
    {message && <p role="status" className="rounded-md border p-3 text-sm">{message}</p>}
    <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
      <Card className="min-w-0">
        <CardHeader><CardTitle>Saved content</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Link href={route} className="text-sm underline">New draft</Link>
          {drafts.length ? <ul className="divide-y">{drafts.slice(0, 20).map((item) => <li key={item.id} className="py-2 text-sm">
            <Link href={`?page=${page}&draft=${item.id}`} className="break-words underline">{item.title}</Link>
            <p className="text-muted-foreground">{item.kind} · {item.approvedAt ? "Approved" : "Draft"}</p>
          </li>)}</ul> : <p className="text-sm text-muted-foreground">No content on this page.</p>}
          <nav aria-label="Content pages" className="flex gap-3 text-sm">
            {page > 1 && <Link href={`?page=${page - 1}`} className="underline">Previous</Link>}
            {drafts.length > 20 && page < 1000 && <Link href={`?page=${page + 1}`} className="underline">Next</Link>}
          </nav>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader><CardTitle className="break-words">{draft?.title ?? "Compose a draft"}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {draft?.generated && <p className="text-sm text-muted-foreground">AI-assisted draft</p>}
          {editable ? <form key={draft ? `${draft.id}:${draft.revision}` : "new"} action={author} className="space-y-3">
            {draft && <><input name="id" type="hidden" value={draft.id} /><input name="revision" type="hidden" value={draft.revision} /></>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Label className="grid gap-1">Title<Input name="title" defaultValue={draft?.title} required maxLength={100} /></Label>
              <div className="grid gap-1"><Label htmlFor="content-kind">Content type</Label>
                <select id="content-kind" name="kind" defaultValue={draft?.kind} className="h-9 rounded-md border bg-background px-2">
                  {contentKinds.map((kind) => <option key={kind}>{kind}</option>)}
                </select>
              </div>
            </div>
            <Label className="grid gap-1">{draft ? "Draft text" : "Draft text or AI brief"}
              <textarea name="text" rows={8} className={textarea} defaultValue={draft?.content} required maxLength={10000} />
            </Label>
            <div className="flex flex-wrap gap-2">
              <Button name="action" value="save">Save draft</Button>
              {!draft && <Button variant="outline" name="action" value="generate">Generate from brief</Button>}
            </div>
            {!draft && <p className="text-xs text-muted-foreground">Generation sends the brief and brand voice to your configured AI provider. Leave out confidential information.</p>}
          </form> : draft && <p className="whitespace-pre-wrap break-words rounded-md border p-3 text-sm">{draft.content}</p>}
          {canReview && draft && <form action={review}>
            <input name="id" type="hidden" value={draft.id} /><input name="revision" type="hidden" value={draft.revision} />
            <Button variant="outline" name="action" value={draft.approvedAt ? "reopen" : "approve"}>{draft.approvedAt ? "Reopen draft" : "Approve content"}</Button>
          </form>}
        </CardContent>
      </Card>
    </div>
    {canReview && <Card>
      <CardHeader><CardTitle>Brand voice and usage</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <form action={updateVoice} className="space-y-3">
          <Label className="grid gap-1">Writing guidelines
            <textarea name="guidelines" rows={4} className={textarea} defaultValue={guidelines} maxLength={3000}
              placeholder="Audience, tone, terminology, preferred calls to action and prohibited claims" />
          </Label>
          <Button variant="outline">Save brand voice</Button>
        </form>
        <p className="text-sm text-muted-foreground">{usage._count._all} successful generations · {usage._sum.inputTokens ?? 0} input tokens · {usage._sum.outputTokens ?? 0} output tokens</p>
      </CardContent>
    </Card>}
  </div>;
}
