import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { calculateLeadScore } from "@/modules/intelligence/lead-scoring";
import { requireCapability } from "@/modules/operations/auth";
import { attributeReferral } from "./referrals";

export const formDefinition = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(600),
  collectCompany: z.boolean(),
  collectPhone: z.boolean(),
});

export const utmField = z.string().trim().min(1).max(80).regex(/^[\p{L}\p{N} ._~-]+$/u).optional().catch(undefined);

export const enquiry = z.object({
  requestKey: z.uuid(),
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().max(120),
  email: z.email().max(254).transform((email) => email.toLowerCase()),
  company: z.string().trim().max(200),
  phone: z.string().trim().max(40),
  message: z.string().trim().min(1).max(3000),
  referralCode: z.uuid().optional(),
  utmSource: utmField,
  utmMedium: utmField,
  utmCampaign: utmField,
});

export async function createGrowthForm(acting: ActiveMembership, input: z.infer<typeof formDefinition>) {
  requireCapability(acting, Capability.CRM_MANAGE);
  return prisma.$transaction(async (tx) => {
    const form = await tx.growthForm.create({ data: { ...formDefinition.parse(input), organisationId: acting.organisationId } });
    await writeAuditLog({ organisationId: acting.organisationId, actorUserId: acting.userId, action: "growth.form_created",
      resourceType: "GrowthForm", resourceId: form.id }, tx);
    return form.id;
  });
}

export async function publishGrowthForm(acting: ActiveMembership, id: string, published: boolean) {
  requireCapability(acting, Capability.ORG_UPDATE_SETTINGS);
  await prisma.$transaction(async (tx) => {
    const result = await tx.growthForm.updateMany({ where: { id, organisationId: acting.organisationId, published: !published }, data: { published } });
    if (result.count) await writeAuditLog({ organisationId: acting.organisationId, actorUserId: acting.userId,
      action: published ? "growth.form_published" : "growth.form_unpublished", resourceType: "GrowthForm", resourceId: id }, tx);
  });
}

export async function listGrowthForms(acting: ActiveMembership, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.growthForm.findMany({
    where: { organisationId: acting.organisationId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20, take: 21,
    select: { id: true, title: true, published: true, publicKey: true, _count: { select: { submissions: true } } },
  });
}

export async function getFormSubmissions(acting: ActiveMembership, id: string, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  const form = await prisma.growthForm.findFirst({
    where: { id, organisationId: acting.organisationId },
    select: { title: true, _count: { select: { submissions: true } }, submissions: {
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * 20,
      take: 21,
      select: { id: true, createdAt: true, utmSource: true, utmMedium: true, utmCampaign: true },
    } },
  });
  if (!form) throw new NotFoundError("Enquiry form not found.");
  return form;
}

export async function getPublishedForm(publicKey: string) {
  return prisma.growthForm.findUnique({
    where: { publicKey, published: true },
    select: { title: true, description: true, collectCompany: true, collectPhone: true },
  });
}

export async function recordEnquiry(publicKey: string, input: z.infer<typeof enquiry>) {
  const data = enquiry.parse(input);
  return prisma.$transaction(async (tx) => {
    const [form] = await tx.$queryRaw<{ id: string; organisationId: string; collectCompany: boolean; collectPhone: boolean }[]>`
      SELECT "id", "organisationId", "collectCompany", "collectPhone" FROM "GrowthForm"
      WHERE "publicKey" = ${publicKey} AND "published" = true FOR SHARE
    `;
    if (!form) throw new NotFoundError("Form not found.");
    const result = await tx.growthFormSubmission.createMany({
      data: { formId: form.id, requestKey: data.requestKey,
        utmSource: data.utmSource, utmMedium: data.utmMedium, utmCampaign: data.utmCampaign }, skipDuplicates: true,
    });
    if (!result.count) return;
    const createdAt = new Date();
    const source = "Website form";
    const phone = form.collectPhone && data.phone ? data.phone : null;
    const companyName = form.collectCompany && data.company ? data.company : null;
    const { score } = calculateLeadScore({
      email: data.email, phone, companyName, source, priority: "MEDIUM",
      estimatedValueMinor: null, nextFollowUpAt: null, createdAt,
    });
    const lead = await tx.lead.create({ data: {
      organisationId: form.organisationId, firstName: data.firstName, lastName: data.lastName || null,
      email: data.email, phone, companyName, source, notes: data.message, score, createdAt,
    }, select: { id: true } });
    const submission = await tx.growthFormSubmission.update({ where: { formId_requestKey: { formId: form.id, requestKey: data.requestKey } },
      data: { leadId: lead.id }, select: { id: true } });
    if (data.referralCode) await attributeReferral(tx, { organisationId: form.organisationId, formId: form.id, submissionId: submission.id,
      code: data.referralCode, email: data.email });
    await writeAuditLog({ organisationId: form.organisationId, actorUserId: null, action: "growth.form_submitted",
      resourceType: "GrowthForm", resourceId: form.id, metadata: { leadId: lead.id } }, tx);
  });
}
