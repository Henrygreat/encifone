import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";
import { z } from "zod";
import { Prisma } from "@prisma/client";

export const growthFilters = z.object({
  days: z.enum(["7", "30", "90"]).catch("30"),
  source: z.string().trim().min(1).max(120).optional().catch(undefined),
});

export async function getGrowthOverview(acting: ActiveMembership, filters: z.infer<typeof growthFilters>, now = new Date()) {
  requireCapability(acting, Capability.CRM_VIEW);
  const createdAt = { gte: new Date(+now - Number(filters.days) * 86_400_000), lte: now };
  const cohort = { organisationId: acting.organisationId, deletedAt: null, createdAt };
  const leads = { ...cohort, source: filters.source };
  const [statuses, sources, newClients, recordedDays] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], where: leads, _count: { _all: true } }),
    prisma.lead.groupBy({ by: ["source"], where: leads, _count: { source: true },
      orderBy: [{ _count: { source: "desc" } }, { source: "asc" }], take: 20 }),
    filters.source ? Promise.resolve(null) : prisma.client.count({ where: cohort }),
    prisma.$queryRaw<{ day: string; count: bigint }[]>`
      SELECT to_char("createdAt", 'YYYY-MM-DD') AS "day", count(*) AS "count"
      FROM "Lead"
      WHERE "organisationId" = ${acting.organisationId}
        AND "deletedAt" IS NULL
        AND "createdAt" >= ${createdAt.gte} AND "createdAt" <= ${now}
        ${filters.source ? Prisma.sql`AND "source" = ${filters.source}` : Prisma.empty}
      GROUP BY 1
    `,
  ]);
  const byDay = new Map(recordedDays.map(({ day, count }) => [day, Number(count)]));
  const trend = [];
  const day = new Date(createdAt.gte);
  day.setUTCHours(0, 0, 0, 0);
  for (; day <= now; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    trend.push({ date, count: byDay.get(date) ?? 0 });
  }
  const total = statuses.reduce((sum, row) => sum + row._count._all, 0);
  const qualified = statuses.find((row) => row.status === "QUALIFIED")?._count._all ?? 0;
  const converted = statuses.find((row) => row.status === "CONVERTED")?._count._all ?? 0;
  return {
    total, qualified, converted, newClients,
    conversion: total ? converted / total : null,
    trend,
    statuses: statuses.map(({ status, _count }) => ({ status, count: _count._all })),
    sources: sources.flatMap((row) => row.source?.trim() ? [{ source: row.source, count: row._count.source }] : []),
  };
}
