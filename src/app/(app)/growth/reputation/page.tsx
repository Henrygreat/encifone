import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BentoGrid } from "@/components/bento/bento-grid";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { env } from "@/lib/env";
import { getFeedbackReport } from "@/modules/growth/feedback";

const route = "/growth/reputation";

export default async function Reputation({ searchParams }: { searchParams: Promise<{ days?: string; page?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const query = await searchParams;
  const days = z.enum(["7", "30", "90"]).catch("30").parse(query.days);
  const page = z.coerce.number().int().min(1).max(1000).catch(1).parse(query.page);
  const { rows, responses, nps, csat } = await getFeedbackReport(acting, Number(days), page);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Reviews & Reputation" description="Measure private client feedback from the portal." />
    <form action={route} className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1"><Label htmlFor="feedback-period">Period</Label>
        <select id="feedback-period" name="days" defaultValue={days} className="h-9 rounded-md border bg-background px-2 text-sm">
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
        </select>
      </div>
      <Button variant="outline">Apply</Button>
    </form>
    <BentoGrid>
      <MetricCard colSpan={4} label="Responses" value={responses} />
      <MetricCard colSpan={4} label="Net Promoter Score" value={nps ?? "Unavailable"} />
      <MetricCard colSpan={4} label="Satisfied responses" value={csat === null ? "Unavailable" : `${csat}%`} />
    </BentoGrid>
    <Card>
      <CardHeader><CardTitle>Feedback inbox</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Clients can submit private feedback at the following link after signing into their portal.</p>
        <input readOnly aria-label="Portal feedback URL" className="w-full rounded-md border bg-background p-2 text-sm" value={new URL("/portal/feedback", env.APP_URL).href} />
        {rows.length ? <ul className="divide-y">{rows.slice(0, 20).map((item) => <li key={item.id} className="space-y-1 py-3 text-sm">
          <p className="break-words font-medium">{item.client.name} · {item.createdAt.toISOString().slice(0, 10)}</p>
          <p className="text-muted-foreground">Recommendation {item.recommendation}/10 · Satisfaction {item.satisfaction}/5</p>
          {item.comment && <p className="whitespace-pre-wrap break-words">{item.comment}</p>}
        </li>)}</ul> : <p className="text-sm text-muted-foreground">No feedback on this page.</p>}
        <nav aria-label="Feedback pages" className="flex gap-3 text-sm">
          {page > 1 && <Link className="underline" href={`?days=${days}&page=${page - 1}`}>Previous</Link>}
          {rows.length > 20 && page < 1000 && <Link className="underline" href={`?days=${days}&page=${page + 1}`}>Next</Link>}
        </nav>
      </CardContent>
    </Card>
  </div>;
}
