import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { getWorkforceAnalytics } from "@/modules/workforce/service";

function toHours(minutes: number) {
  return (minutes / 60).toFixed(1);
}

export default async function ResourcePlanningPage() {
  const acting = await requireActiveMembership();
  const canView = roleHasCapability(acting.role, Capability.ANALYTICS_VIEW);
  const workforce = canView ? await getWorkforceAnalytics(acting) : null;

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Resource Planning" description="Review recorded hours and timesheet approval workload." />
      {workforce ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">Billable hours</CardTitle></CardHeader>
          <CardContent className="text-3xl font-semibold">{toHours(workforce.billableMinutes)}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Non-billable hours</CardTitle></CardHeader>
          <CardContent className="text-3xl font-semibold">{toHours(workforce.nonBillableMinutes)}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Pending timesheets</CardTitle></CardHeader>
          <CardContent className="text-3xl font-semibold">{workforce.pendingTimesheets}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Approved timesheets</CardTitle></CardHeader>
          <CardContent className="text-3xl font-semibold">{workforce.approvedTimesheets}</CardContent>
        </Card>
      </div> : <p role="status">You do not have permission to view resource analytics.</p>}
    </div>
  );
}
