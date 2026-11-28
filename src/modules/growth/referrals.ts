import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { ValidationError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";

export const referralInput = z.object({ clientId: z.cuid(), formId: z.cuid() });

export async function loadReferrals(acting: ActiveMembership, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  const { organisationId } = acting;
  const [links, clients, forms] = await Promise.all([
    prisma.growthReferralLink.findMany({ where: { organisationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20, take: 21, select: { id: true, code: true, active: true,
        client: { select: { name: true } }, form: { select: { title: true, publicKey: true, published: true } },
        _count: { select: { attributions: true } } } }),
    prisma.client.findMany({ where: { organisationId, deletedAt: null }, orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 100, select: { id: true, name: true } }),
    prisma.growthForm.findMany({ where: { organisationId, published: true }, orderBy: [{ title: "asc" }, { id: "asc" }],
      take: 100, select: { id: true, title: true } }),
  ]);
  return { links, clients, forms };
}

export async function createReferralLink(acting: ActiveMembership, input: z.infer<typeof referralInput>) {
  requireCapability(acting, Capability.CRM_MANAGE);
  const data = referralInput.parse(input);
  const { organisationId, userId } = acting;
  return prisma.$transaction(async (tx) => {
    const [client, form] = await Promise.all([
      tx.client.findFirst({ where: { id: data.clientId, organisationId, deletedAt: null }, select: { id: true } }),
      tx.growthForm.findFirst({ where: { id: data.formId, organisationId, published: true }, select: { id: true } }),
    ]);
    if (!client || !form) throw new ValidationError(["Choose a client and published form in this organisation."]);
    const link = await tx.growthReferralLink.create({ data: { ...data, organisationId }, select: { id: true, code: true } });
    await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.referral_link_created",
      resourceType: "GrowthReferralLink", resourceId: link.id }, tx);
    return link;
  });
}

export async function revokeReferral(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.CRM_MANAGE);
  const { organisationId, userId } = acting;
  await prisma.$transaction(async (tx) => {
    const result = await tx.growthReferralLink.updateMany({ where: { organisationId, id, active: true }, data: { active: false } });
    if (result.count) await writeAuditLog({ organisationId, actorUserId: userId, action: "growth.referral_link_revoked",
      resourceType: "GrowthReferralLink", resourceId: id }, tx);
  });
}

export async function attributeReferral(tx: Prisma.TransactionClient, input: {
  organisationId: string; formId: string; submissionId: string; code: string; email: string;
}) {
  const { organisationId, formId, submissionId, code, email } = input;
  const link = await tx.growthReferralLink.findFirst({ where: { organisationId, formId, code, active: true, client: { deletedAt: null } },
    select: { id: true, clientId: true, client: { select: { primaryContact: { select: { organisationId: true, emails: true } } } } } });
  if (!link) return;
  const primary = link.client.primaryContact;
  if (primary?.organisationId === organisationId && Array.isArray(primary.emails) && primary.emails.some((entry) =>
    entry && typeof entry === "object" && "address" in entry && typeof entry.address === "string" && entry.address.toLowerCase() === email,
  )) return;
  const ownAccount = await tx.clientPortalUser.findFirst({ where: { organisationId, clientId: link.clientId, email: { equals: email, mode: "insensitive" } },
    select: { id: true } });
  if (ownAccount) return;
  const recipientKey = createHash("sha256").update(formId).update("\0").update(email).digest("hex");
  await tx.growthReferralAttribution.createMany({ data: { submissionId, referralLinkId: link.id, formId, recipientKey }, skipDuplicates: true });
}
