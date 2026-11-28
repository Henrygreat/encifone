import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { OperationsWorkspace } from "@/components/operations/operations-workspace";

export default async function Page() {
  const { organisationId, role } = await requireActiveMembership();

  return (
    <OperationsWorkspace
      key={organisationId}
      organisationId={organisationId}
      title="Knowledge Base"
      noun="article"
      endpoint="/api/v1/knowledge/articles"
      description="Browse and publish internal or client-facing articles."
      canView={roleHasCapability(role, Capability.KNOWLEDGE_VIEW)}
      canManage={roleHasCapability(role, Capability.KNOWLEDGE_MANAGE)}
      statuses={["DRAFT","PUBLISHED","ARCHIVED"]}
      columns={["title","slug"]}
      fields={[
        ["title","Title","required"],
        ["slug","URL slug","required"],
        ["content","Article content","textarea",true],
        ["tags","Tags (comma separated)","tags"],
        ["categoryId","Category","categories"],
        ["reviewDueAt","Review due","date"],
        ["isClientVisible","Visible in client portal when published","checkbox"],
      ]}
    />
  );
}
