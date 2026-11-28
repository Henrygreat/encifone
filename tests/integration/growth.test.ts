import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { registerOwner } from "@/modules/identity/service";
import { getGrowthOverview } from "@/modules/growth/overview";
import { createAudience, previewAudience } from "@/modules/growth/audiences";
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
    await prisma.contact.createMany({ data: [
      { organisationId: acting.organisationId, firstName: "Matching", lastName: "Contact", tags: ["VIP"], language: "en" },
      { organisationId: acting.organisationId, firstName: "Other", lastName: "Contact", tags: ["VIP"], language: "fr" },
      { organisationId: foreign.organisationId, firstName: "Foreign", lastName: "Contact", tags: ["VIP"], language: "en" },
    ] });
    const input = { name: "English VIPs", definition: { match: "AND" as const, rules: [
      { field: "tag" as const, value: "VIP" }, { field: "language" as const, value: "EN" },
    ] } };
    const audienceId = await createAudience(acting, input);
    await expect(previewAudience(acting, audienceId, 1)).resolves.toMatchObject({ total: 1, contacts: [{ firstName: "Matching" }] });
    const anyId = await createAudience(acting, { ...input, name: "Any VIP or English", definition: { ...input.definition, match: "OR" } });
    await expect(previewAudience(acting, anyId, 1)).resolves.toMatchObject({ total: 2 });
    await expect(previewAudience(foreign, audienceId, 1)).rejects.toThrow(/not found/i);
    await expect(createAudience({ ...acting, role: "READ_ONLY_AUDITOR" }, input)).rejects.toThrow(/permission/i);
    await expect(createAudience(acting, input)).rejects.toHaveProperty("issues");
  } finally {
    for (const owner of [acting, foreign]) {
      await prisma.auditLog.deleteMany({ where: { organisationId: owner.organisationId } });
      await prisma.organisation.delete({ where: { id: owner.organisationId } });
      await prisma.user.delete({ where: { id: owner.userId } });
    }
  }
});
