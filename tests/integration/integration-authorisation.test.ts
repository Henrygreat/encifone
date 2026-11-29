import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { registerOwner } from "@/modules/identity/service";
import { issueLinkIntent, consumeLinkIntent } from "@/modules/identity/link-intent";
import { discoverFacebookPages, facebookConsent } from "@/modules/growth/facebook-pages";
import { connectFacebookPage, disconnectSocialAccount, issueFacebookState, listDiscoveredPages,
  listSocialAccounts, storeFacebookSelection, validateFacebookState } from "@/modules/growth/social-connections";
import { decryptSecret } from "@/lib/crypto";
import { membershipIdFor } from "../helpers/membership";

describe("identity and social authorisation", () => {
  it("binds a reauthenticated link to one user and provider and consumes it once", async () => {
    const nonce = await issueLinkIntent("user-a", "google");
    expect(await consumeLinkIntent(nonce, "user-a", "azure-ad")).toBe(false);
    expect(await consumeLinkIntent(nonce, "user-a", "google")).toBe(false);
    const valid = await issueLinkIntent("user-a", "google");
    expect(await Promise.all([
      consumeLinkIntent(valid, "user-a", "google"), consumeLinkIntent(valid, "user-a", "google"),
    ])).toEqual(expect.arrayContaining([true, false]));
  });

  it("filters Meta Page discovery and uses the exact callback during exchange", async () => {
    const settings = { id: "123", secret: "fixture-secret", version: "v27.0", callback: "https://kora.encif.com/api/v1/integrations/facebook/callback" };
    const mocked = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "user-token", expires_in: 600 }))
      .mockResolvedValueOnce(Response.json({ data: [
        { id: "1", name: "Publisher", access_token: "page-token", tasks: ["CREATE_CONTENT"] },
        { id: "2", name: "Viewer", access_token: "other-token", tasks: ["ANALYZE"] },
      ] }));
    try {
      expect(facebookConsent(settings, "state").searchParams.get("redirect_uri")).toBe(settings.callback);
      await expect(discoverFacebookPages(settings, "code")).resolves.toMatchObject({ pages: [{ id: "1" }] });
      const exchange = new URL(String(mocked.mock.calls[0][0]));
      expect(exchange.hostname).toBe("graph.facebook.com");
      expect(exchange.searchParams.get("redirect_uri")).toBe(settings.callback);
      expect(mocked.mock.calls[1][1]?.headers).toEqual({ Authorization: "Bearer user-token" });
    } finally {
      mocked.mockRestore();
    }
  });

  it("keeps Page selection, stored credentials, and disconnect isolated by organisation", async () => {
    async function owner() {
      const record = await registerOwner({ name: "Integration reviewer", password: "Local-test-pass1",
        email: `integration-${randomUUID()}@test.clientos.invalid`, organisationName: "Integration test" });
      return { ...record, role: "ORGANISATION_OWNER" as const, membershipId: await membershipIdFor(record.userId, record.organisationId) };
    }
    const acting = await owner();
    const foreign = await owner();
    try {
      const state = await issueFacebookState(acting);
      expect(await validateFacebookState(acting, state)).toBe(true);
      expect(await validateFacebookState(acting, state)).toBe(false);
      const foreignState = await issueFacebookState(acting);
      expect(await validateFacebookState(foreign, foreignState)).toBe(false);
      const nonce = await storeFacebookSelection(acting, {
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
        pages: [{ id: "123", name: "Fixture Page", access_token: "page-token", tasks: ["CREATE_CONTENT"] }],
      });
      expect(await listDiscoveredPages(acting, nonce)).toEqual([{ id: "123", name: "Fixture Page" }]);
      expect(await connectFacebookPage(foreign, nonce, "123")).toBe(false);
      expect(await connectFacebookPage(acting, nonce, "123")).toBe(true);
      expect(await connectFacebookPage(acting, nonce, "123")).toBe(false);
      const [account] = await listSocialAccounts(acting);
      expect(account).not.toHaveProperty("encryptedToken");
      const stored = await prisma.growthSocialAccount.findUniqueOrThrow({ where: { id: account.id } });
      expect(stored.encryptedToken).not.toContain("page-token");
      expect(decryptSecret(stored.encryptedToken!)).toBe("page-token");
      expect(await listSocialAccounts(foreign)).toEqual([]);
      expect(await disconnectSocialAccount(foreign, account.id)).toBe(false);
      expect(await disconnectSocialAccount(acting, account.id)).toBe(true);
      await expect(prisma.growthSocialAccount.findUniqueOrThrow({ where: { id: account.id } })).resolves.toMatchObject({ encryptedToken: null });
    } finally {
      await prisma.organisation.deleteMany({ where: { id: { in: [acting.organisationId, foreign.organisationId] } } });
      await prisma.user.deleteMany({ where: { id: { in: [acting.userId, foreign.userId] } } });
    }
  });
});
