import { getFinanceDocumentOptions } from "@/modules/finance/service";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { FinanceList } from "./finance-list";
import { invoiceEmailConfigured } from "@/modules/finance/invoice-delivery";
import { invoiceGatewayConfigured } from "@/modules/payments/invoice-payment-gateway";

export default async function Page() {
  const acting = await requireActiveMembership();
  const options = roleHasCapability(acting.role, Capability.FINANCE_MANAGE) ? await getFinanceDocumentOptions(acting) : null;
  return <>
    {roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS) && (
      <Link href="/finance-settings" className="mx-6 mt-4 self-start text-sm underline">Finance &amp; Billing settings</Link>
    )}
    <FinanceList key={acting.organisationId} organisationId={acting.organisationId} options={options}
      canView={roleHasCapability(acting.role, Capability.FINANCE_VIEW)}
      canManageTests={roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS)}
      canSend={invoiceEmailConfigured()} canRefundStripe={invoiceGatewayConfigured()} />
  </>;
}
import Link from "next/link";
