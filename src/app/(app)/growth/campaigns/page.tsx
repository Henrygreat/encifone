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
import { prisma } from "@/lib/prisma";
import { campaignAction, campaignDraft, changeCampaign, getCampaign, listCampaigns, saveCampaign } from "@/modules/growth/campaigns";
import { CampaignComposer } from "./composer";

const route = "/growth/campaigns";
const identifier = z.cuid();
const revision = z.coerce.number().int().nonnegative();
const empty = { subject: "", previewText: "", body: "" };
const labels = { DRAFT: "Draft", IN_REVIEW: "In review", APPROVED: "Approved", CANCELLED: "Cancelled" };

async function save(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = z.cuid().optional().parse(form.get("id") ?? undefined);
  const input = campaignDraft.safeParse(Object.fromEntries(form));
  const destination = id ? `?campaign=${id}&` : "?";
  if (!input.success) redirect(`${route}${destination}result=invalid`);
  let saved: string;
  try {
    saved = await saveCampaign(acting, input.data, id ? { id, revision: revision.parse(form.get("revision")) } : undefined);
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}${destination}result=changed`);
    throw error;
  }
  redirect(`${route}?campaign=${saved}`);
}

async function transition(form: FormData) {
  "use server";
  const acting = await requireActiveMembership();
  const id = identifier.parse(form.get("id"));
  let saved: string;
  try {
    saved = await changeCampaign(acting, id, revision.parse(form.get("revision")), campaignAction.parse(form.get("action")));
  } catch (error) {
    if (error instanceof ValidationError) redirect(`${route}?campaign=${id}&result=changed`);
    throw error;
  }
  redirect(`${route}?campaign=${saved}`);
}

export default async function Campaigns({ searchParams }: { searchParams: Promise<{ campaign?: string; page?: string; result?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const page = z.coerce.number().int().min(1).max(1000).catch(1).parse(query.page);
  const id = identifier.safeParse(query.campaign).data;
  const canManage = roleHasCapability(acting.role, Capability.CRM_MANAGE);
  const canApprove = roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS);
  const [campaigns, campaign, audiences] = await Promise.all([
    listCampaigns(acting, page),
    id ? getCampaign(acting, id).catch((error) => {
      if (error instanceof NotFoundError) notFound();
      throw error;
    }) : null,
    canManage ? prisma.growthAudience.findMany({ where: { organisationId: acting.organisationId },
      orderBy: [{ name: "asc" }, { id: "asc" }], take: 100, select: { id: true, name: true } }) : [],
  ]);
  const editable = canManage && (!campaign || campaign.status === "DRAFT");
  const message = campaign ? { subject: campaign.subject, previewText: campaign.previewText, body: campaign.body } : empty;
  const missingAudience = campaign && !audiences.some((audience) => audience.id === campaign.audienceId) ? campaign.audienceId : null;
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Campaigns" description="Draft, preview and approve email campaign content." />
    <Card>
      <CardHeader><CardTitle>Campaign library</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {canManage && <Link href={route} className="text-sm underline">New campaign</Link>}
        {campaigns.length ? <ul className="divide-y">
          {campaigns.slice(0, 20).map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <Link href={`?page=${page}&campaign=${item.id}`} className="break-all underline">{item.name}</Link>
            <span className="text-muted-foreground">{item.audience.name} · {labels[item.status]}</span>
          </li>)}
        </ul> : <p className="text-sm text-muted-foreground">No campaigns on this page.</p>}
        <nav aria-label="Campaign pages" className="flex gap-3 text-sm">
          {page > 1 && <Link className="underline" href={`?page=${page - 1}`}>Previous</Link>}
          {campaigns.length > 20 && page < 1000 && <Link className="underline" href={`?page=${page + 1}`}>Next</Link>}
        </nav>
      </CardContent>
    </Card>
    {(campaign || canManage) && <Card>
      <CardHeader><CardTitle>{campaign ? `${campaign.name} · ${labels[campaign.status]}` : "Create a draft"}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {query.result && <p role="alert" className="text-sm text-destructive">{query.result === "invalid"
          ? "Enter a name, audience, subject and email body."
          : "The draft or audience changed. Review the current values before trying again."}</p>}
        {editable ? audiences.length || missingAudience ? <form action={save} className="space-y-4">
          {campaign && <><input type="hidden" name="id" value={campaign.id} /><input type="hidden" name="revision" value={campaign.revision} /></>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Label className="grid gap-1">Campaign name<Input name="name" defaultValue={campaign?.name} required maxLength={100} /></Label>
            <div className="grid gap-1"><Label htmlFor="campaign-audience">Audience</Label>
              <select id="campaign-audience" name="audienceId" required defaultValue={campaign?.audienceId ?? ""} className="h-9 rounded-md border bg-background px-2">
                <option value="">Choose an audience</option>
                {missingAudience && <option value={missingAudience}>Current audience</option>}
                {audiences.map((audience) => <option key={audience.id} value={audience.id}>{audience.name}</option>)}
              </select>
            </div>
          </div>
          <CampaignComposer key={campaign ? `${campaign.id}:${campaign.revision}` : "new"} initial={message} editable />
          <Button type="submit">Save draft</Button>
        </form> : <Link href="/growth/audiences" className="text-sm underline">Create an audience to start a campaign</Link>
          : campaign && <CampaignComposer key={`${campaign.id}:${campaign.revision}`} initial={message} editable={false} />}
        {campaign && <form action={transition} className="flex flex-wrap gap-2 border-t pt-3">
          <input type="hidden" name="id" value={campaign.id} /><input type="hidden" name="revision" value={campaign.revision} />
          {canManage && campaign.status === "DRAFT" && <Button name="action" value="submit">Submit for review</Button>}
          {canApprove && campaign.status === "IN_REVIEW" && <Button name="action" value="approve">Approve content</Button>}
          {canManage && (campaign.status === "APPROVED" || campaign.status === "IN_REVIEW") && <Button variant="outline" name="action" value="reopen">Reopen draft</Button>}
          {canManage && <Button variant="outline" name="action" value="duplicate">Duplicate</Button>}
          {canManage && campaign.status !== "CANCELLED" && <Button variant="outline" name="action" value="cancel">Cancel campaign</Button>}
        </form>}
        <p className="text-sm text-muted-foreground">Approval records a content decision. Delivery is unavailable until marketing consent and dispatch are configured.</p>
      </CardContent>
    </Card>}
  </div>;
}
