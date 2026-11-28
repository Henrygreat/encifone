import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";
import type { ActivePortalSession } from "@/modules/portal/auth";

export const feedbackInput = z.object({
  requestKey: z.uuid(),
  recommendation: z.number().int().min(0).max(10),
  satisfaction: z.number().int().min(1).max(5),
  comment: z.string().trim().max(2000),
});

export async function recordFeedback(session: ActivePortalSession, input: z.infer<typeof feedbackInput>) {
  const data = feedbackInput.parse(input);
  const { organisationId, clientId, portalUserId } = session;
  await prisma.$transaction(async (tx) => {
    if (!await tx.client.findFirst({ where: { id: clientId, organisationId, deletedAt: null }, select: { id: true } })) {
      throw new NotFoundError("Client not found.");
    }
    const result = await tx.growthFeedback.createMany({
      data: { ...data, organisationId, clientId, portalUserId }, skipDuplicates: true,
    });
    if (result.count) await writeAuditLog({ organisationId, actorUserId: null, action: "growth.feedback_received",
      resourceType: "Client", resourceId: clientId, metadata: { portalUserId } }, tx);
  });
}

export async function getFeedbackReport(acting: ActiveMembership, days: number, page: number, now = new Date()) {
  requireCapability(acting, Capability.CRM_VIEW);
  const where = { organisationId: acting.organisationId, createdAt: { gte: new Date(+now - days * 86_400_000), lte: now } };
  const [ratings, rows] = await Promise.all([
    prisma.growthFeedback.groupBy({ by: ["recommendation", "satisfaction"], where, _count: { _all: true } }),
    prisma.growthFeedback.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 21, skip: (page - 1) * 20,
      select: { id: true, recommendation: true, satisfaction: true, comment: true, createdAt: true, client: { select: { name: true } } } }),
  ]);
  let responses = 0, promoters = 0, detractors = 0, satisfied = 0;
  for (const row of ratings) {
    const count = row._count._all;
    responses += count;
    if (row.recommendation >= 9) promoters += count;
    if (row.recommendation <= 6) detractors += count;
    if (row.satisfaction >= 4) satisfied += count;
  }
  return { rows, responses, nps: responses ? Math.round(100 * (promoters - detractors) / responses) : null,
    csat: responses ? Math.round(100 * satisfied / responses) : null };
}
