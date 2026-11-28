import { notFound } from "next/navigation";
import { BentoCard, BentoEmptyState, BentoGrid } from "@/components/bento/bento-grid";
import { LeadSourceChart } from "@/components/dashboard/lead-source-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { Sparkline } from "@/components/ui/sparkline";
import { branding } from "@/config/branding";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { getGrowthOverview, growthFilters } from "@/modules/growth/overview";

export default async function GrowthOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.CRM_VIEW)) notFound();
  const filters = growthFilters.parse(await searchParams);
  const result = await getGrowthOverview(acting, filters);
  const metrics = [
    ["Leads generated", result.total],
    ["Currently qualified leads", result.qualified],
    ["Converted leads", result.converted],
    ["Lead conversion rate", result.conversion === null ? "Unavailable" : new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 }).format(result.conversion)],
    ["New client records", result.newClients ?? "Unavailable"],
  ] as const;
  return (
    <div className="mx-auto w-full max-w-[1760px] min-w-0 space-y-5 p-4 sm:p-6">
      <PageHeader title={branding.suite.growth} description="Review lead acquisition and conversion across your CRM." />
      <form action="/growth" className="flex flex-wrap items-end gap-3">
        <Label className="grid gap-1">Period
          <select name="days" defaultValue={filters.days} className="h-9 rounded-md border bg-background px-2 text-sm">
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </select>
        </Label>
        <Label className="grid gap-1">CRM lead source<Input name="source" defaultValue={filters.source} maxLength={120} placeholder="All sources" /></Label>
        <Button type="submit" variant="outline">Apply filters</Button>
      </form>
      <BentoGrid>
        {metrics.map(([label, value]) => <MetricCard key={label} colSpan={4} accentModule="crm" label={label} value={value} />)}
        <BentoCard colSpan={4}>
          <h2 className="font-medium">Reporting scope</h2>
          <p className="text-sm text-muted-foreground">Lead measures use the current status of CRM leads created in the selected period and exclude deleted leads. Client records cannot be filtered by lead source.</p>
        </BentoCard>
        <BentoCard colSpan={6} accentModule="crm">
          <h2 className="font-medium">Daily lead acquisition</h2>
          {result.total ? <>
            <div aria-hidden="true"><Sparkline data={result.trend.map((day) => day.count)} className="h-28" accentModule="crm" /></div>
            <details>
              <summary className="cursor-pointer text-sm">Daily counts in UTC</summary>
              <dl className="mt-2 max-h-52 space-y-1 overflow-y-auto text-sm">
                {result.trend.map(({ date, count }) => <div key={date} className="flex justify-between"><dt>{date}</dt><dd>{count}</dd></div>)}
              </dl>
            </details>
          </> : <BentoEmptyState title="No lead activity" description="No leads match this period and source." />}
        </BentoCard>
        <BentoCard colSpan={6} accentModule="sales">
          <h2 className="font-medium">Current lead stages</h2>
          {result.statuses.length ? <dl className="space-y-2 text-sm">
            {result.statuses.map(({ status, count }) => <div key={status} className="flex justify-between gap-3 border-b pb-2 last:border-0">
              <dt className="capitalize">{status.toLowerCase()}</dt><dd className="tabular-nums">{count}</dd>
            </div>)}
          </dl> : <BentoEmptyState title="No lead stages to report" description="The selected cohort contains no leads." />}
        </BentoCard>
        <BentoCard colSpan={12} accentModule="crm">
          <h2 className="font-medium">Acquisition sources</h2>
          {result.sources.length ? <>
            <LeadSourceChart data={result.sources} />
            <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {result.sources.map(({ source, count }) => <div key={source} className="flex min-w-0 justify-between gap-3 rounded-md border p-2">
                <dt className="break-words">{source}</dt><dd className="tabular-nums">{count}</dd>
              </div>)}
            </dl>
          </> : <BentoEmptyState title="No lead sources recorded" description="Add a source to new CRM leads to see acquisition data here." />}
          <p className="text-xs text-muted-foreground">Up to 20 recorded sources matching the filters.</p>
        </BentoCard>
      </BentoGrid>
    </div>
  );
}
