import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";

export const platforms = ["Facebook Pages", "Instagram", "LinkedIn", "X", "TikTok", "YouTube"] as const;
export const socialDate = z.iso.date().refine((date) => date >= "2000-01-01" && date <= "2099-12-31");
export const socialDraft = z.object({
  title: z.string().trim().min(1).max(100),
  platform: z.enum(platforms),
  body: z.string().trim().min(1).max(5000),
  plannedDate: socialDate,
});

export async function listSocialDrafts(acting: ActiveMembership, from: string, before: string, platform?: (typeof platforms)[number]) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.growthSocialDraft.findMany({
    where: { organisationId: acting.organisationId, plannedDate: { gte: from, lt: before }, platform },
    orderBy: [{ plannedDate: "asc" }, { id: "asc" }], take: 101,
    select: { id: true, title: true, platform: true, plannedDate: true, approvedAt: true, revision: true },
  });
}

export async function getSocialDraft(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.CRM_VIEW);
  const draft = await prisma.growthSocialDraft.findUnique({ where: { id, organisationId: acting.organisationId } });
  if (!draft) throw new NotFoundError("Social draft not found.");
  return draft;
}

export async function saveSocialDraft(acting: ActiveMembership, input: z.infer<typeof socialDraft>, current?: { id: string; revision: number }) {
  requireCapability(acting, Capability.CRM_MANAGE);
  const data = socialDraft.parse(input);
  const { organisationId, userId } = acting;
  return prisma.$transaction(async (tx) => {
    let id: string;
    if (current) {
      const saved = await tx.growthSocialDraft.updateMany({
        where: { ...current, organisationId, approvedAt: null },
        data: { ...data, revision: { increment: 1 } },
      });
      if (!saved.count) throw new ValidationError(["The draft changed or was approved."]);
      id = current.id;
    } else {
      id = (await tx.growthSocialDraft.create({ data: { organisationId, ...data }, select: { id: true } })).id;
    }
    await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.social_draft_saved", resourceType: "GrowthSocialDraft", resourceId: id }, tx);
    return id;
  });
}

export async function reviewSocialDraft(acting: ActiveMembership, id: string, revision: number, approve: boolean) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  const { organisationId, userId } = acting;
  await prisma.$transaction(async (tx) => {
    const saved = await tx.growthSocialDraft.updateMany({
      where: { id, revision, organisationId, approvedAt: approve ? null : { not: null } },
      data: { approvedAt: approve ? new Date() : null, revision: { increment: 1 } },
    });
    if (!saved.count) throw new ValidationError(["The draft changed before review."]);
    await writeAuditLog({ organisationId, actorUserId: userId, action: approve ? "growth.social_approved" : "growth.social_reopened",
      resourceType: "GrowthSocialDraft", resourceId: id }, tx);
  });
}
