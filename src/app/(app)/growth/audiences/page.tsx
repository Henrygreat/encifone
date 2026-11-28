import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { audienceSchema, createAudience, listAudiences, previewAudience, ruleFields } from "@/modules/growth/audiences";

const route = "/growth/audiences";
const fieldLabels = { tag: "Tag", status: "CRM status", language: "Language", leadSource: "Lead source" };

async function create(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const input = audienceSchema.safeParse({
    name: form.get("name"),
    definition: {
      match: form.get("match"),
      rules: ruleFields.map((_, index) => ({ field: form.get(`field${index}`), value: form.get(`value${index}`) }))
        .filter(({ field, value }) => field || value),
    },
  });
  if (!input.success) redirect(`${route}?result=invalid`);
  let id: string;
  try {
    id = await createAudience(acting, input.data);
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?result=duplicate`);
    throw error;
  }
  redirect(`${route}?audience=${id}`);
}

export default async function Audiences({ searchParams }: {
  searchParams: Promise<{ audience?: string; page?: string; contactPage?: string; result?: string }>;
}) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const pageNumber = z.coerce.number().int().min(1).max(1000).catch(1);
  const page = pageNumber.parse(query.page);
  const contactPage = pageNumber.parse(query.contactPage);
  const audiences = await listAudiences(acting, page);
  const id = z.cuid().safeParse(query.audience).data;
  const preview = id && await previewAudience(acting, id, contactPage).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const selected = id ? `&audience=${id}` : "";
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Audiences" description="Save dynamic segments using existing CRM contacts." />
    {roleHasCapability(acting.role, Capability.CRM_MANAGE) && <Card>
      <CardHeader><CardTitle>Create a dynamic audience</CardTitle></CardHeader>
      <CardContent>
        {query.result && <p role="alert" className="mb-3 text-sm text-destructive">{query.result === "duplicate"
          ? "An audience with this name already exists."
          : "Choose at least one complete rule. CRM status accepts ACTIVE, INACTIVE or ARCHIVED."}</p>}
        <form action={create} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Label className="grid gap-1">Audience name<Input name="name" required maxLength={80} /></Label>
            <Label className="grid gap-1">Match rules
              <select className="h-9 rounded-md border bg-background px-2" name="match"><option value="AND">All rules</option><option value="OR">Any rule</option></select>
            </Label>
          </div>
          {ruleFields.map((_, index) => <div key={index} className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor={`audience-rule-${index}`}>Rule {index + 1}</Label>
              <select id={`audience-rule-${index}`} className="h-9 rounded-md border bg-background px-2" name={`field${index}`}>
                <option value="">Unused</option>
                {ruleFields.map((field) => <option key={field} value={field}>{fieldLabels[field]}</option>)}
              </select>
            </div>
            <Label className="grid gap-1">Value {index + 1}<Input name={`value${index}`} maxLength={120} /></Label>
          </div>)}
          <Button type="submit">Save audience</Button>
        </form>
      </CardContent>
    </Card>}
    <Card>
      <CardHeader><CardTitle>Saved audiences</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {audiences.length ? <ul className="space-y-2">{audiences.slice(0, 20).map((audience) => <li key={audience.id}>
          <Link className="break-words underline" aria-current={audience.id === id ? "page" : undefined} href={`?page=${page}&audience=${audience.id}`}>{audience.name}</Link>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">No audiences on this page.</p>}
        <nav className="flex gap-4 text-sm" aria-label="Audience pages">
          {page > 1 && <Link className="underline" href={`?page=${page - 1}${selected}`}>Previous audiences</Link>}
          {audiences.length > 20 && page < 1000 && <Link className="underline" href={`?page=${page + 1}${selected}`}>More audiences</Link>}
        </nav>
      </CardContent>
    </Card>
    {preview && <Card>
      <CardHeader><CardTitle className="break-words">{preview.name} · {preview.total} matching contacts</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Uses {preview.definition.match === "AND" ? "all" : "any"} of these rules. Contact eligibility for marketing messages requires separate consent.</p>
        <ul className="space-y-1 text-sm">{preview.definition.rules.map((rule, index) => <li className="break-words" key={index}>{fieldLabels[rule.field]} · {rule.value}</li>)}</ul>
        {preview.contacts.length ? <ul className="space-y-1 border-t pt-3 text-sm">
          {preview.contacts.map((contact) => <li key={contact.id} className="break-words">{contact.firstName} {contact.lastName} · {contact.status.toLowerCase()}</li>)}
        </ul> : <p className="text-sm text-muted-foreground">No matching contacts on this page.</p>}
        <nav className="flex gap-4 text-sm" aria-label="Contact pages">
          {contactPage > 1 && <Link className="underline" href={`?page=${page}${selected}&contactPage=${contactPage - 1}`}>Previous contacts</Link>}
          {contactPage * 25 < preview.total && contactPage < 1000 && <Link className="underline" href={`?page=${page}${selected}&contactPage=${contactPage + 1}`}>More contacts</Link>}
        </nav>
      </CardContent>
    </Card>}
  </div>;
}
