import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { registerOwner } from "@/modules/identity/service";
import { getGrowthOverview } from "@/modules/growth/overview";
import { membershipIdFor } from "../helpers/membership";

it("filters CRM acquisition by organisation, source and cohort without exposing restricted data", async () => {
  async function owner() {
    const id = randomUUID();
    const { userId, organisationId } = await registerOwner({
      name: "Growth owner", email: `growth-${id}@test.clientos.invalid`, password: "password123", organisationName: `Growth ${id}`,
    });
    return { userId, organisationId, membershipId: await membershipIdFor(userId, organisationId), role: "ORGANISATION_OWNER" as const };
  }
  const [acting, foreign] = await Promise.all([owner(), owner()]);
  try {
    const now = new Date();
    await prisma.lead.createMany({ data: [
      { organisationId: acting.organisationId, source: "Referral", status: "CONVERTED" },
      { organisationId: acting.organisationId, source: "Website", status: "QUALIFIED" },
      { organisationId: acting.organisationId, source: "Referral", createdAt: new Date(+now - 31 * 86_400_000) },
      { organisationId: acting.organisationId, source: "Referral", deletedAt: now },
      { organisationId: foreign.organisationId, source: "Referral", status: "CONVERTED" },
    ] });
    const end = new Date();
    await expect(getGrowthOverview(acting, { days: "30" }, end)).resolves.toMatchObject({ total: 2, qualified: 1, converted: 1, conversion: 0.5 });
    await expect(getGrowthOverview(acting, { days: "30", source: "Referral" }, end)).resolves.toMatchObject({
      total: 1, converted: 1, newClients: null, sources: [{ source: "Referral", count: 1 }],
    });
    const trend = (await getGrowthOverview(acting, { days: "7", source: "Referral" }, end)).trend;
    expect(trend.reduce((total, day) => total + day.count, 0)).toBe(1);
    expect(trend.at(-1)).toMatchObject({ date: end.toISOString().slice(0, 10) });
    await expect(getGrowthOverview({ ...acting, role: "CONTRACTOR" }, { days: "30" })).rejects.toThrow(/permission/i);
  } finally {
    for (const owner of [acting, foreign]) {
      await prisma.auditLog.deleteMany({ where: { organisationId: owner.organisationId } });
      await prisma.organisation.delete({ where: { id: owner.organisationId } });
      await prisma.user.delete({ where: { id: owner.userId } });
    }
  }
});
