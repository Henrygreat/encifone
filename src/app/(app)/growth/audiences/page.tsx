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
import { audienceRuleLimit, audienceSchema, countAudienceMatches, createAudience, definitionSchema, listAudiences, previewAudience, ruleFields } from "@/modules/growth/audiences";
import { checkRateLimit, RateLimitError } from "@/lib/rate-limit";
import { RuleBuilder } from "./rule-builder";

const route = "/growth/audiences";
const fieldLabels = { tag: "Tag", status: "CRM status", language: "Language", leadSource: "Lead source" };

function rulesFromForm(form: FormData) {
  const values = form.getAll("value");
  return { match: form.get("match"), rules: form.getAll("field").map((field, index) => ({ field, value: values[index] })) };
}

async function count(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const definition = definitionSchema.safeParse(rulesFromForm(form));
  if (!definition.success) return { error: "Complete each rule before checking matches." };
  try {
    await checkRateLimit(`growth-audience-preview:${acting.organisationId}:${acting.userId}`, 20, 60, true);
  } catch (error) {
    return { error: error instanceof RateLimitError ? "Preview limit reached. Try again shortly." : "Preview is temporarily unavailable." };
  }
  return { total: await countAudienceMatches(acting, definition.data) };
}

async function create(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const input = audienceSchema.safeParse({
    name: form.get("name"),
    definition: rulesFromForm(form),
  });
  if (!input.success) redirect(`${route}?result=invalid`);
  let id: string;
  try {
    id = await createAudience(acting, input.data, z.cuid().optional().parse(form.get("id") ?? undefined));
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?result=duplicate`);
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  redirect(`${route}?audience=${id}`);
}

export default async function Audiences({ searchParams }: {
  searchParams: Promise<{ audience?: string; page?: string; contactPage?: string; result?: string; edit?: string }>;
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
  const editing = id && query.edit === "1" ? preview : null;
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Audiences" description="Save dynamic segments using existing CRM contacts." />
    {roleHasCapability(acting.role, Capability.CRM_MANAGE) && <Card>
      <CardHeader><CardTitle>{editing ? "Edit dynamic audience" : "Create a dynamic audience"}</CardTitle></CardHeader>
      <CardContent>
        {query.result && <p role="alert" className="mb-3 text-sm text-destructive">{query.result === "duplicate"
          ? "An audience with this name already exists."
          : "Choose at least one complete rule. CRM status accepts ACTIVE, INACTIVE or ARCHIVED."}</p>}
        <form key={editing ? id : "new"} action={create} className="space-y-4">
          {editing && <input type="hidden" name="id" value={id} />}
          <Label className="grid gap-1">Audience name<Input name="name" defaultValue={editing ? editing.name : ""} required maxLength={80} /></Label>
          <RuleBuilder options={ruleFields.map((field) => [field, fieldLabels[field]])} initial={editing ? editing.definition.rules : undefined}
            match={editing ? editing.definition.match : undefined} limit={audienceRuleLimit} preview={count} />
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
        {roleHasCapability(acting.role, Capability.CRM_MANAGE) && <Link className="text-sm underline" href={`?page=${page}${selected}&edit=1`}>Edit audience</Link>}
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
