import { z } from "zod";
import { Capability, roleHasCapability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";
import { getGrowthOverview } from "./overview";

export const reportDays = z.enum(["7", "30", "90"]).catch("30");
type Days = z.infer<typeof reportDays>;
const DAY = 86_400_000;

async function period(acting: ActiveMembership, days: Days, end: Date, withEvidence: boolean) {
  const organisationId = acting.organisationId;
  const createdAt = { gte: new Date(+end - Number(days) * DAY), lte: end };
  const submissions = { createdAt, form: { organisationId } };
  const [crm, forms, referrals, sources, receipts] = await Promise.all([
    getGrowthOverview(acting, { days }, end),
    prisma.growthFormSubmission.count({ where: submissions }),
    prisma.growthReferralAttribution.count({ where: { createdAt, referralLink: { organisationId } } }),
    withEvidence ? prisma.growthFormSubmission.groupBy({
      by: ["utmSource"], where: { ...submissions, utmSource: { not: null } },
      _count: { utmSource: true }, orderBy: [{ _count: { utmSource: "desc" } }, { utmSource: "asc" }], take: 20,
    }) : [],
    roleHasCapability(acting.role, Capability.FINANCE_VIEW) ? prisma.payment.groupBy({
      by: ["currency"], where: { organisationId, status: "SUCCEEDED", receivedAt: createdAt },
      _sum: { amountMinor: true, refundedMinor: true },
    }) : [],
  ]);
  return {
    leads: crm.total, qualified: crm.qualified, converted: crm.converted, clients: crm.newClients,
    conversion: crm.conversion, forms, referrals,
    sources: sources.flatMap((source) => source.utmSource ? [{ source: source.utmSource, count: source._count.utmSource }] : []),
    receipts: receipts.map(({ currency, _sum }) => ({ currency, minor: (_sum.amountMinor ?? 0) - (_sum.refundedMinor ?? 0) })),
  };
}

export async function getAnalytics(acting: ActiveMembership, days: Days, now = new Date()) {
  requireCapability(acting, Capability.CRM_VIEW);
  const currentStart = new Date(+now - Number(days) * DAY);
  const [current, previous] = await Promise.all([
    period(acting, days, now, true),
    period(acting, days, new Date(+currentStart - 1), false),
  ]);
  const rows = [
    { metric: "Lead records created", current: current.leads, previous: previous.leads },
    { metric: "Currently qualified", current: current.qualified, previous: previous.qualified },
    { metric: "Currently converted", current: current.converted, previous: previous.converted },
    { metric: "Lead conversion (%)", current: percent(current.conversion), previous: percent(previous.conversion) },
    { metric: "Client records created", current: current.clients, previous: previous.clients },
    { metric: "Public enquiry submissions", current: current.forms, previous: previous.forms },
    { metric: "Attributed referral enquiries", current: current.referrals, previous: previous.referrals },
  ];
  const finance = [...new Set([...current.receipts, ...previous.receipts].map((row) => row.currency))]
    .filter((currency) => /^[A-Z]{3}$/.test(currency)).sort().map((currency) => ({
      currency,
      current: current.receipts.find((row) => row.currency === currency)?.minor ?? 0,
      previous: previous.receipts.find((row) => row.currency === currency)?.minor ?? 0,
    }));
  return { rows, finance, sources: current.sources };
}

function percent(rate: number | null) {
  return rate === null ? null : Math.round(rate * 1000) / 10;
}
