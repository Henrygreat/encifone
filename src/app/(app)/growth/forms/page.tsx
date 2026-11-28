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
import { env } from "@/lib/env";
import { createGrowthForm, formDefinition, getFormSubmissions, listGrowthForms, publishGrowthForm } from "@/modules/growth/forms";
import { NotFoundError } from "@/lib/api-errors";

const route = "/growth/forms";

async function create(data: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const form = formDefinition.safeParse({
    title: data.get("title"), description: data.get("description"), collectCompany: data.has("collectCompany"), collectPhone: data.has("collectPhone"),
  });
  if (!form.success) redirect(`${route}?result=invalid`);
  await createGrowthForm(acting, form.data);
  redirect(route);
}

async function publish(data: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  await publishGrowthForm(acting, z.cuid().parse(data.get("id")), z.enum(["on", "off"]).parse(data.get("action")) === "on");
  redirect(route);
}

export default async function Forms({ searchParams }: { searchParams: Promise<{ page?: string; result?: string; submissions?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const page = z.coerce.number().int().min(1).max(1000).catch(1).parse(query.page);
  const id = z.cuid().safeParse(query.submissions).data;
  if (query.submissions && !id) notFound();
  if (id) {
    const form = await getFormSubmissions(acting, id, page).catch((error) => {
      if (error instanceof NotFoundError) notFound();
      throw error;
    });
    return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <PageHeader title={form.title} description={`${form._count.submissions} recorded enquiries`}
        actions={<Button asChild variant="outline"><Link href={route}>Back to forms</Link></Button>} />
      <Card>
        <CardHeader><CardTitle>Form submissions</CardTitle></CardHeader>
        <CardContent>
          {form.submissions.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead><tr className="border-b"><th scope="col" className="p-2">Received (UTC)</th><th scope="col" className="p-2">Source</th>
              <th scope="col" className="p-2">Medium</th><th scope="col" className="p-2">Campaign</th></tr></thead>
            <tbody>{form.submissions.slice(0, 20).map((row) => <tr key={row.id} className="border-b">
              <td className="whitespace-nowrap p-2">{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
              <td className="p-2">{row.utmSource ?? "Unrecorded"}</td><td className="p-2">{row.utmMedium ?? "Unrecorded"}</td>
              <td className="p-2">{row.utmCampaign ?? "Unrecorded"}</td>
            </tr>)}</tbody>
          </table></div> : <p role="status" className="text-sm text-muted-foreground">No enquiries on this page.</p>}
        </CardContent>
      </Card>
      <nav aria-label="Submission pages" className="flex gap-3 text-sm">
        {page > 1 && <Link className="underline" href={`?submissions=${id}&page=${page - 1}`}>Previous</Link>}
        {form.submissions.length > 20 && page < 1000 && <Link className="underline" href={`?submissions=${id}&page=${page + 1}`}>Next</Link>}
      </nav>
    </div>;
  }
  const forms = await listGrowthForms(acting, page);
  const canPublish = roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Lead capture forms" description="Publish enquiry forms that create leads in your CRM." />
    {roleHasCapability(acting.role, Capability.CRM_MANAGE) && <Card>
      <CardHeader><CardTitle>Create an enquiry form</CardTitle></CardHeader>
      <CardContent>
        {query.result === "invalid" && <p role="alert" className="mb-3 text-sm text-destructive">Enter a title and description within the field limits.</p>}
        <form action={create} className="space-y-3">
          <Label className="grid gap-1">Form title<Input name="title" required maxLength={100} /></Label>
          <Label className="grid gap-1">Description<textarea name="description" required maxLength={600} rows={3} className="rounded-md border bg-background p-2 text-sm" /></Label>
          <div className="flex flex-wrap gap-4">
            <Label><input type="checkbox" name="collectCompany" /> Ask for company</Label>
            <Label><input type="checkbox" name="collectPhone" /> Ask for phone number</Label>
          </div>
          <Button type="submit">Save draft</Button>
        </form>
      </CardContent>
    </Card>}
    {forms.length === 0 && <p className="text-sm text-muted-foreground">No forms on this page.</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      {forms.slice(0, 20).map((form) => {
        const url = new URL(`/capture/${form.publicKey}`, env.APP_URL).href;
        return <Card key={form.id} className="min-w-0">
          <CardHeader><CardTitle className="break-words">{form.title}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{form.published ? "Published" : "Draft"} · {form._count.submissions} submissions</p>
            <Link href={`?submissions=${form.id}`} className="block text-sm underline">View submissions</Link>
            {form.published && <>
              <a href={url} className="text-sm underline">Open public form</a>
              <Label className="grid gap-1">Embed code
                <textarea readOnly rows={3} className="w-full rounded-md border bg-background p-2 font-mono text-xs"
                  value={`<iframe src="${url}" title="Enquiry form" width="100%" height="760" loading="lazy"></iframe>`} />
              </Label>
            </>}
            {canPublish && <form action={publish}>
              <input type="hidden" name="id" value={form.id} />
              <Button name="action" value={form.published ? "off" : "on"} variant="outline">{form.published ? "Unpublish" : "Publish form"}</Button>
            </form>}
          </CardContent>
        </Card>;
      })}
    </div>
    <nav aria-label="Form pages" className="flex gap-3 text-sm">
      {page > 1 && <Link className="underline" href={`?page=${page - 1}`}>Previous</Link>}
      {forms.length > 20 && page < 1000 && <Link className="underline" href={`?page=${page + 1}`}>Next</Link>}
    </nav>
  </div>;
}
