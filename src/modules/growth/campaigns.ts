import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";

export const campaignDraft = z.object({
  name: z.string().trim().min(1).max(100),
  audienceId: z.cuid(),
  subject: z.string().trim().min(1).max(150).regex(/^[^\r\n]+$/),
  previewText: z.string().trim().max(150),
  body: z.string().trim().min(1).max(10_000),
});

export async function listCampaigns(acting: ActiveMembership, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.growthCampaign.findMany({
    where: { organisationId: acting.organisationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20,
    take: 21,
    select: { id: true, name: true, status: true, audience: { select: { name: true } } },
  });
}

export async function getCampaign(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.CRM_VIEW);
  const campaign = await prisma.growthCampaign.findUnique({ where: { id, organisationId: acting.organisationId } });
  if (!campaign) throw new NotFoundError("Campaign not found.");
  return campaign;
}

export async function saveCampaign(acting: ActiveMembership, draft: z.infer<typeof campaignDraft>, current?: { id: string; revision: number }) {
  requireCapability(acting, Capability.CRM_MANAGE);
  const { organisationId, userId } = acting;
  const parsed = campaignDraft.parse(draft);
  return prisma.$transaction(async (tx) => {
    const audience = await tx.growthAudience.findUnique({ where: { id: parsed.audienceId, organisationId } });
    if (!audience) throw new ValidationError(["Choose an audience from this organisation."]);
    let id: string;
    if (current) {
      const result = await tx.growthCampaign.updateMany({
        where: { ...current, organisationId, status: "DRAFT" },
        data: { ...parsed, revision: { increment: 1 } },
      });
      if (result.count !== 1) throw new ValidationError(["The campaign changed. Reload before saving."]);
      id = current.id;
    } else {
      const campaign = await tx.growthCampaign.create({ data: { organisationId, ...parsed }, select: { id: true } });
      id = campaign.id;
    }
    await writeAuditLog({ organisationId, actorUserId: userId, action: current ? "growth.campaign_updated" : "growth.campaign_created",
      resourceType: "GrowthCampaign", resourceId: id }, tx);
    return id;
  });
}

export const campaignAction = z.enum(["submit", "approve", "reopen", "cancel", "duplicate"]);

export async function changeCampaign(acting: ActiveMembership, id: string, revision: number, action: z.infer<typeof campaignAction>) {
  requireCapability(acting, action === "approve" ? Capability.ORG_UPDATE_SETTINGS : Capability.CRM_MANAGE);
  const campaign = await getCampaign(acting, id);
  if (action === "duplicate") {
    const draft = campaignDraft.parse({ ...campaign, name: `${campaign.name.slice(0, 92)} (copy)` });
    return saveCampaign(acting, draft);
  }
  const next = {
    submit: campaign.status === "DRAFT" ? "IN_REVIEW" : null,
    approve: campaign.status === "IN_REVIEW" ? "APPROVED" : null,
    reopen: campaign.status === "IN_REVIEW" || campaign.status === "APPROVED" ? "DRAFT" : null,
    cancel: campaign.status !== "CANCELLED" ? "CANCELLED" : null,
  } as const;
  const status = next[action];
  if (!status) throw new ValidationError(["This action is unavailable in the current status."]);
  await prisma.$transaction(async (tx) => {
    const result = await tx.growthCampaign.updateMany({
      where: { id, organisationId: acting.organisationId, revision, status: campaign.status },
      data: { status, revision: { increment: 1 } },
    });
    if (result.count !== 1) throw new ValidationError(["The campaign changed. Reload before applying the action."]);
    await writeAuditLog({ organisationId: acting.organisationId, actorUserId: acting.userId, action: `growth.campaign_${action}`,
      resourceType: "GrowthCampaign", resourceId: id, metadata: { status } }, tx);
  });
  return id;
}
