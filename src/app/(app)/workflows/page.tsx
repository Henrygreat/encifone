import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { WorkflowsWorkspace } from "./workspace";

export default async function WorkflowsPage() {
  const { organisationId, role } = await requireActiveMembership();
  return <WorkflowsWorkspace key={organisationId} organisationId={organisationId}
    canView={roleHasCapability(role, Capability.WORKFLOW_VIEW)}
    canManage={roleHasCapability(role, Capability.WORKFLOW_MANAGE)} />;
}
