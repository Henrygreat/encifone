import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { LeadSourceChart } from "@/components/dashboard/lead-source-chart";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { formatFinanceMoney } from "@/lib/finance-money";
import { getAnalytics, reportDays } from "@/modules/growth/analytics";

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const days = reportDays.parse((await searchParams).days);
  const { rows, finance, sources } = await getAnalytics(acting, days);
  return <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <PageHeader title="Growth Analytics" description="Compare CRM acquisition and recorded enquiries with the preceding period." />
    <form action="/growth/analytics" className="flex flex-wrap items-end gap-3">
      <div className="grid gap-1"><Label htmlFor="growth-period">Reporting period</Label>
        <select id="growth-period" name="days" defaultValue={days} className="h-9 rounded-md border bg-background px-2 text-sm">
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
        </select>
      </div>
      <Button variant="outline">Compare periods</Button>
      <Link className="px-2 py-2 text-sm underline" href={`/api/v1/growth/analytics/export?days=${days}`} prefetch={false}>Download comparison CSV</Link>
    </form>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader><CardTitle>Period comparison</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <table className="w-full text-sm">
            <thead><tr className="border-b text-muted-foreground"><th className="pb-2 text-left" scope="col">Measure</th>
              <th className="pb-2 text-right" scope="col">Current</th><th className="pb-2 text-right" scope="col">Previous</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.metric} className="border-b last:border-0">
              <th className="py-2 pr-2 text-left font-medium" scope="row">{row.metric}</th>
              <td className="text-right tabular-nums">{row.current ?? "—"}</td><td className="text-right tabular-nums">{row.previous ?? "—"}</td>
            </tr>)}</tbody>
          </table>
          <p className="text-xs text-muted-foreground">Lead conversion uses current statuses of leads created during each period. A dash indicates an unavailable rate.</p>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader><CardTitle>Tracked form sources</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {sources.length ? <>
            <LeadSourceChart data={sources} />
            <dl className="grid gap-1 text-sm">{sources.map(({ source, count }) => <div key={source} className="flex justify-between gap-2">
              <dt className="break-all">{source}</dt><dd>{count}</dd>
            </div>)}</dl>
          </> : <p className="text-sm text-muted-foreground">No submissions with a UTM source were recorded in this period.</p>}
          <p className="text-xs text-muted-foreground">Up to 20 sources from enquiry URLs. Their values are supplied by the link and are unverified.</p>
        </CardContent>
      </Card>
      {roleHasCapability(acting.role, Capability.FINANCE_VIEW) && <Card className="min-w-0 lg:col-span-2">
        <CardHeader><CardTitle>Recorded finance collections</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {finance.length ? <dl className="grid gap-2 sm:grid-cols-2">{finance.map((row) => <div key={row.currency} className="rounded-md border p-3">
            <dt className="font-medium">{row.currency}</dt>
            <dd className="text-sm">Current {formatFinanceMoney(row.current, row.currency)} · Previous {formatFinanceMoney(row.previous, row.currency)}</dd>
          </div>)}</dl> : <p className="text-sm text-muted-foreground">No successful payments with a recorded receipt date in these periods.</p>}
          <p className="text-xs text-muted-foreground">Successful payments are grouped by receipt date and currency. Values are net of refunds recorded to date and include all sources. Marketing-attributed revenue is unavailable.</p>
        </CardContent>
      </Card>}
    </div>
  </div>;
}
