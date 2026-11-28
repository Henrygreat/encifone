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
import { ValidationError } from "@/lib/api-errors";
import { env } from "@/lib/env";
import { createReferralLink, loadReferrals, referralInput, revokeReferral } from "@/modules/growth/referrals";

const route = "/growth/referrals";

async function create(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const input = referralInput.safeParse(Object.fromEntries(form));
  if (!input.success) redirect(`${route}?result=invalid`);
  try {
    await createReferralLink(acting, input.data);
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?result=invalid`);
    throw error;
  }
  redirect(route);
}

async function revoke(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  await revokeReferral(acting, z.cuid().parse(form.get("id")));
  redirect(route);
}

export default async function Referrals({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const page = z.coerce.number().int().min(1).max(1000).catch(1).parse(query.page);
  const { links, clients, forms } = await loadReferrals(acting, page);
  const canManage = roleHasCapability(acting.role, Capability.CRM_MANAGE);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Referral links" description="Give clients trackable links to your published enquiry forms." />
    {canManage && <Card>
      <CardHeader><CardTitle>Create a referral link</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {query.result && <p role="alert" className="text-sm text-destructive">Choose a current client and published form from this organisation.</p>}
        {clients.length && forms.length ? <form action={create} className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1"><Label htmlFor="referrer">Referring client</Label>
            <select id="referrer" name="clientId" className="h-9 rounded-md border bg-background px-2" required defaultValue="">
              <option value="">Choose a client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
          </div>
          <div className="grid gap-1"><Label htmlFor="referral-form">Published form</Label>
            <select id="referral-form" name="formId" className="h-9 rounded-md border bg-background px-2" required defaultValue="">
              <option value="">Choose a form</option>{forms.map((form) => <option key={form.id} value={form.id}>{form.title}</option>)}
            </select>
          </div>
          <Button className="justify-self-start">Create link</Button>
        </form> : <p className="text-sm text-muted-foreground">Add a CRM client and publish a lead capture form to create a referral link.</p>}
      </CardContent>
    </Card>}
    {links.length === 0 && <p className="text-sm text-muted-foreground">No referral links on this page.</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      {links.slice(0, 20).map((link) => {
        const url = new URL(`/capture/${link.form.publicKey}`, env.APP_URL);
        url.searchParams.set("ref", link.code);
        return <Card key={link.id} className="min-w-0">
          <CardHeader><CardTitle className="break-words">{link.client.name} · {link.form.title}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{link.active ? link.form.published ? "Active" : "Form unpublished" : "Revoked"} · {link._count.attributions} attributed enquiries</p>
            {link.active && link.form.published && <Label className="grid gap-1">Referral URL<Input readOnly value={url.href} /></Label>}
            {link.active && canManage && <form action={revoke}>
              <input type="hidden" name="id" value={link.id} /><Button variant="outline">Revoke link</Button>
            </form>}
          </CardContent>
        </Card>;
      })}
    </div>
    <nav aria-label="Referral pages" className="flex gap-3 text-sm">
      {page > 1 && <Link href={`?page=${page - 1}`} className="underline">Previous</Link>}
      {links.length > 20 && page < 1000 && <Link href={`?page=${page + 1}`} className="underline">Next</Link>}
    </nav>
  </div>;
}
