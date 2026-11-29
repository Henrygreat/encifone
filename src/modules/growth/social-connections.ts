import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { ActiveMembership } from "@/core/tenancy";
import { Capability } from "@/core/permissions";
import { writeAuditLog } from "@/core/audit";
import { requireCapability } from "@/modules/operations/auth";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { encryptSecret, decryptSecret } from "@/lib/crypto";
import { facebookPage } from "./facebook-pages";

const ttl = 600;
export const facebookStateCookie = "kora_facebook_state";
export const facebookSelectionCookie = "kora_facebook_selection";
export const ticket = z.string().regex(/^[a-f0-9]{64}$/);
const binding = (acting: ActiveMembership) => [acting.organisationId, acting.userId, acting.membershipId].join(":");
const namespace = (type: string, nonce: string) => `social:facebook:${type}:${nonce}`;
const selection = z.object({ binding: z.string(), pages: z.array(facebookPage).max(100), expiresAt: z.iso.datetime(), canPublish: z.boolean().default(false) });

export async function issueFacebookState(acting: ActiveMembership) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const state = randomBytes(32).toString("hex");
  await redis.set(namespace("state", state), binding(acting), "EX", ttl);
  return state;
}

export async function validateFacebookState(acting: ActiveMembership, state: string) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  return await redis.getdel(namespace("state", ticket.parse(state))) === binding(acting);
}

export async function storeFacebookSelection(acting: ActiveMembership, options: Omit<z.input<typeof selection>, "binding">) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const nonce = randomBytes(32).toString("hex");
  await redis.set(namespace("selection", nonce), encryptSecret(JSON.stringify({ ...options, binding: binding(acting) })), "EX", ttl);
  return nonce;
}

async function readSelection(acting: ActiveMembership, nonce: string) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const raw = await redis.get(namespace("selection", ticket.parse(nonce)));
  if (!raw) return null;
  const data = selection.parse(JSON.parse(decryptSecret(raw)));
  return data.binding === binding(acting) && Date.parse(data.expiresAt) > Date.now() ? data : null;
}

export async function listDiscoveredPages(acting: ActiveMembership, nonce: string) {
  return (await readSelection(acting, nonce))?.pages.map(({ id, name }) => ({ id, name })) ?? [];
}

export async function connectFacebookPage(acting: ActiveMembership, nonce: string, pageId: string) {
  const data = await readSelection(acting, nonce);
  const page = data?.pages.find((record) => record.id === pageId);
  if (!data || !page || !await redis.getdel(namespace("selection", nonce))) return false;
  const { organisationId, userId } = acting;
  const provider = "facebook-pages";
  const fields = { label: page.name, encryptedToken: encryptSecret(page.access_token), expiresAt: new Date(data.expiresAt), disabledAt: null, canPublish: data.canPublish };
  await prisma.$transaction(async (tx) => {
    const account = await tx.growthSocialAccount.upsert({
      where: { organisationId_provider_providerAccountId: { organisationId, provider, providerAccountId: page.id } },
      create: { organisationId, provider, providerAccountId: page.id, ...fields },
      update: { ...fields, connectedAt: new Date() },
    });
    await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.social_account_connected",
      resourceType: "GrowthSocialAccount", resourceId: account.id, metadata: { provider } }, tx);
  });
  return true;
}

export async function listSocialAccounts(acting: ActiveMembership) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  return prisma.growthSocialAccount.findMany({
    where: { organisationId: acting.organisationId }, orderBy: [{ label: "asc" }, { id: "asc" }],
    take: 100, select: { id: true, label: true, provider: true, disabledAt: true, expiresAt: true, connectedAt: true, canPublish: true },
  });
}

export async function disconnectSocialAccount(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const { organisationId, userId } = acting;
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.growthSocialAccount.updateMany({
      where: { id, organisationId, disabledAt: null }, data: { encryptedToken: null, disabledAt: new Date() },
    });
    if (count) await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.social_account_disconnected",
      resourceType: "GrowthSocialAccount", resourceId: id }, tx);
    return count === 1;
  });
}
