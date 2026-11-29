import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { encryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { registerOwner } from "@/modules/identity/service";
import { reviewSocialDraft, saveSocialDraft } from "@/modules/growth/social";
import { cancelSocialDelivery, readSocialDeliveries, runDueSocialDeliveries, scheduleSocialDelivery } from "@/modules/growth/social-delivery";
import { membershipIdFor } from "../helpers/membership";

it("delivers confirmed posts once and never resends ambiguous or cancelled deliveries", async () => {
  vi.stubEnv("FACEBOOK_PAGES_ENABLED", "true");
  vi.stubEnv("FACEBOOK_PUBLISHING_ENABLED", "true");
  vi.stubEnv("FACEBOOK_PAGES_CLIENT_ID", "123");
  vi.stubEnv("FACEBOOK_GRAPH_API_VERSION", "v27.0");
  vi.stubEnv("FACEBOOK_PAGES_CLIENT_SECRET", "fixture");
  const owner = await registerOwner({ email: `delivery-${randomUUID()}@example.test`, name: "Reviewer", password: "Local-publisher-123", organisationName: "Delivery test" });
  const acting = { ...owner, role: "ORGANISATION_OWNER" as const, membershipId: await membershipIdFor(owner.userId, owner.organisationId) };
  const fetch = vi.spyOn(globalThis, "fetch");
  fetch.mockImplementation(async (url) => {
    if (String(url).endsWith("/1/feed")) return Response.json({ id: "1_99" });
    throw new Error("Ambiguous transport failure");
  });
  try {
    const accounts = await Promise.all(["1", "2", "3"].map((providerAccountId) => prisma.growthSocialAccount.create({ data: {
      organisationId: owner.organisationId, provider: "facebook-pages", providerAccountId, label: `Page ${providerAccountId}`,
      encryptedToken: encryptSecret("fixture-token"), canPublish: true, expiresAt: new Date(Date.now() + 3600_000),
    } })));
    const draft = await saveSocialDraft(acting, { title: "Announcement", body: "Approved copy", plannedDate: "2026-11-29", platform: "Facebook Pages" });
    const ids = accounts.map((account) => account.id);
    await expect(scheduleSocialDelivery(acting, draft, 0, ids, new Date())).rejects.toThrow();
    await reviewSocialDraft(acting, draft, 0, true);
    await expect(scheduleSocialDelivery({ ...acting, organisationId: "different-org" }, draft, 1, ids, new Date())).rejects.toThrow();
    await expect(scheduleSocialDelivery(acting, draft, 1, ids, new Date())).resolves.toBe(3);
    await expect(scheduleSocialDelivery(acting, draft, 1, ids, new Date())).resolves.toBe(0);
    const scheduled = await readSocialDeliveries(acting, draft);
    const cancelId = scheduled.find(({ account }) => account.label === "Page 3")!.id;
    await expect(cancelSocialDelivery(acting, draft, cancelId)).resolves.toBe(true);
    await Promise.all([runDueSocialDeliveries(), runDueSocialDeliveries()]);
    await runDueSocialDeliveries();
    expect(fetch).toHaveBeenCalledTimes(2);
    const results = await readSocialDeliveries(acting, draft);
    expect(results).toEqual(expect.arrayContaining([
      expect.objectContaining({ status: "PUBLISHED", externalId: "1_99" }),
      expect.objectContaining({ status: "UNKNOWN", externalId: null }),
      expect.objectContaining({ status: "CANCELLED", externalId: null }),
    ]));
  } finally {
    fetch.mockRestore();
    vi.unstubAllEnvs();
    await prisma.organisation.delete({ where: { id: owner.organisationId } });
    await prisma.user.delete({ where: { id: owner.userId } });
  }
});
