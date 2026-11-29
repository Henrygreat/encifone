import type { ActiveMembership } from "@/core/tenancy";
import { Capability } from "@/core/permissions";
import { writeAuditLog } from "@/core/audit";
import { requireCapability } from "@/modules/operations/auth";
import { ValidationError } from "@/lib/api-errors";
import { decryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { facebookPublishingEnabled, facebookSettings, publishFacebookText } from "./facebook-pages";

export async function scheduleSocialDelivery(acting: ActiveMembership, draftId: string, revision: number, ids: string[], at: Date) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const { organisationId, userId } = acting;
  const now = new Date();
  const accounts = [...new Set(ids)];
  if (!facebookPublishingEnabled() || !facebookSettings() || !accounts.length || accounts.length > 20 ||
    !Number.isFinite(at.getTime()) || at.getTime() > now.getTime() + 30 * 86_400_000) {
    throw new ValidationError(["Publishing is unavailable or the requested destinations or date are invalid."]);
  }
  const scheduledAt = at < now ? now : at;
  return prisma.$transaction(async (tx) => {
    // Lock the existing approved revision so reapproval/reopening cannot race scheduling.
    const [draft] = await tx.$queryRaw<{ body: string }[]>`
      SELECT "body" FROM "GrowthSocialDraft"
      WHERE "id" = ${draftId} AND "organisationId" = ${organisationId}
        AND "revision" = ${revision} AND "approvedAt" IS NOT NULL AND "platform" = 'Facebook Pages'
      FOR UPDATE`;
    if (!draft) throw new ValidationError(["This approved draft changed or cannot be published to Facebook Pages."]);
    const eligible = await tx.growthSocialAccount.count({
      where: { id: { in: accounts }, organisationId, provider: "facebook-pages", disabledAt: null,
        expiresAt: { gt: scheduledAt }, canPublish: true, encryptedToken: { not: null } },
    });
    if (eligible !== accounts.length) throw new ValidationError(["One or more Pages need publishing authorisation or will expire before delivery."]);
    const { count } = await tx.growthSocialDelivery.createMany({
      data: accounts.map((accountId) => ({ organisationId, draftId, draftRevision: revision, accountId, body: draft.body, scheduledAt })),
      skipDuplicates: true,
    });
    if (count) await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.social_delivery_scheduled",
      resourceType: "GrowthSocialDraft", resourceId: draftId, metadata: { count } }, tx);
    return count;
  });
}

export async function readSocialDeliveries(acting: ActiveMembership, draftId: string) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.growthSocialDelivery.findMany({
    where: { draftId, organisationId: acting.organisationId }, orderBy: [{ scheduledAt: "desc" }, { id: "asc" }], take: 100,
    select: { id: true, scheduledAt: true, status: true, failure: true, externalId: true, account: { select: { label: true } } },
  });
}

export async function cancelSocialDelivery(acting: ActiveMembership, draftId: string, id: string) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const { organisationId, userId } = acting;
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.growthSocialDelivery.updateMany({
      where: { id, draftId, organisationId, status: "SCHEDULED" },
      data: { status: "CANCELLED", finishedAt: new Date() },
    });
    if (count) await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.social_delivery_cancelled",
      resourceType: "GrowthSocialDelivery", resourceId: id }, tx);
    return count === 1;
  });
}

export async function runDueSocialDeliveries(now = new Date()) {
  // A crash after a network request can leave the outcome ambiguous. Never
  // re-queue those claims based on age alone.
  await prisma.growthSocialDelivery.updateMany({
    where: { status: "SENDING", startedAt: { lt: new Date(now.getTime() - 300_000) } },
    data: { status: "UNKNOWN", finishedAt: now, failure: "Delivery was interrupted. Check the Page before taking further action." },
  });
  const settings = facebookPublishingEnabled() && facebookSettings();
  if (!settings) return;
  const due = await prisma.growthSocialDelivery.findMany({
    where: { status: "SCHEDULED", scheduledAt: { lte: now } }, orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    take: 12, select: { id: true },
  });
  for (const { id } of due) {
    const claimed = await prisma.growthSocialDelivery.updateMany({
      where: { id, status: "SCHEDULED" }, data: { status: "SENDING", startedAt: new Date() },
    });
    if (!claimed.count) continue;
    const job = await prisma.growthSocialDelivery.findUnique({
      where: { id }, include: { account: true, draft: { select: { approvedAt: true, revision: true } } },
    });
    if (!job) continue;
    let result: Awaited<ReturnType<typeof publishFacebookText>>;
    if (job.scheduledAt.getTime() < now.getTime() - 3_600_000) {
      result = { status: "FAILED", failure: "The send window expired while delivery was unavailable." };
    } else if (!job.draft.approvedAt || job.draft.revision !== job.draftRevision) {
      result = { status: "FAILED", failure: "The approved draft revision is no longer current." };
    } else if (job.account.disabledAt || job.account.provider !== "facebook-pages" || !job.account.canPublish ||
      !job.account.encryptedToken || job.account.expiresAt <= new Date()) {
      result = { status: "FAILED", failure: "This Page requires a new publishing connection." };
    } else {
      let token: string | undefined;
      try { token = decryptSecret(job.account.encryptedToken); } catch { /* Require a fresh connection. */ }
      result = token
        ? await publishFacebookText(settings, job.account.providerAccountId, token, job.body)
        : { status: "FAILED", failure: "This Page credential could not be read. Reconnect the Page." };
    }
    await prisma.growthSocialDelivery.updateMany({ where: { id, status: "SENDING" }, data: { ...result, finishedAt: new Date() } });
  }
}
