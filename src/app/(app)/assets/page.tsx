import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { OperationsWorkspace } from "@/components/operations/operations-workspace";

export default async function Page() {
  const { organisationId, role } = await requireActiveMembership();

  return (
    <OperationsWorkspace
      key={organisationId}
      organisationId={organisationId}
      title="Assets"
      noun="asset"
      endpoint="/api/v1/assets"
      description="Manage physical and digital assets, ownership and renewals."
      canView={roleHasCapability(role, Capability.ASSET_VIEW)}
      canManage={roleHasCapability(role, Capability.ASSET_MANAGE)}
      statuses={["ACTIVE","MAINTENANCE","RETIRED","INACTIVE"]}
      columns={["name","reference","type"]}
      fields={[
        ["name","Name","required"],
        ["reference","Asset reference","required"],
        ["type","Asset type","required"],
        ["ownershipType","Ownership","select",["ORGANISATION","CLIENT"]],
        ["clientId","Client","clients"],
        ["location","Location","text"],
        ["purchaseDate","Purchase date","date"],
        ["purchaseCostMinor","Purchase cost (minor units)","number"],
        ["currency","Currency code","text"],
        ["warrantyUntil","Warranty expires","date"],
        ["renewalDate","Renewal date","date"],
      ]}
    />
  );
}
