import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { OperationsWorkspace } from "@/components/operations/operations-workspace";

export default async function Page() {
  const { organisationId, role } = await requireActiveMembership();

  return (
    <OperationsWorkspace
      key={organisationId}
      organisationId={organisationId}
      title="Service Requests"
      noun="request"
      endpoint="/api/v1/service-requests"
      description="Track and fulfil client service requests."
      canView={roleHasCapability(role, Capability.SERVICE_REQUEST_VIEW)}
      canManage={roleHasCapability(role, Capability.SERVICE_REQUEST_MANAGE)}
      statuses={["SUBMITTED","TRIAGED","AWAITING_APPROVAL","IN_PROGRESS","RESOLVED","CLOSED"]}
      columns={["title","priority","client.name"]}
      fields={[
        ["title","Title","required"],
        ["clientId","Client","clients",true],
        ["description","Description","textarea"],
        ["category","Category","text"],
        ["priority","Priority","select",["MEDIUM","LOW","HIGH","URGENT"]],
        ["urgency","Urgency","select",["MEDIUM","LOW","HIGH","CRITICAL"]],
        ["slaDueAt","SLA due","datetime-local"],
      ]}
    />
  );
}
