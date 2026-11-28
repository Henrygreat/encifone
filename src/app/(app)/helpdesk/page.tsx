import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { OperationsWorkspace } from "@/components/operations/operations-workspace";

export default async function HelpdeskPage() {
  const { organisationId, role } = await requireActiveMembership();

  return (
    <OperationsWorkspace
      key={organisationId}
      organisationId={organisationId}
      title="Helpdesk"
      noun="ticket"
      endpoint="/api/v1/helpdesk/tickets"
      description="Manage support tickets and track their resolution."
      canView={roleHasCapability(role, Capability.HELPDESK_VIEW)}
      canManage={roleHasCapability(role, Capability.HELPDESK_MANAGE)}
      statuses={["OPEN", "PENDING", "IN_PROGRESS", "RESOLVED", "CLOSED", "REOPENED"]}
      columns={["subject", "reference", "priority"]}
      fields={[
        ["subject", "Subject", "required"],
        ["description", "Description", "textarea"],
        ["clientId", "Client", "clients"],
        ["category", "Category", "text"],
        ["queue", "Queue", "text"],
        ["priority", "Priority", "select", ["MEDIUM", "LOW", "HIGH", "URGENT"]],
        ["severity", "Severity", "select", ["MEDIUM", "LOW", "HIGH", "CRITICAL"]],
        ["slaDueAt", "SLA due", "datetime-local"],
      ]}
    />
  );
}
