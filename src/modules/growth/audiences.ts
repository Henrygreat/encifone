import { Prisma } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError, ValidationError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";

export const ruleFields = ["tag", "status", "language", "leadSource"] as const;
const value = z.string().trim().min(1).max(120);
const rule = z.discriminatedUnion("field", [
  z.object({ field: z.literal("tag"), value }),
  z.object({ field: z.literal("status"), value: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]) }),
  z.object({ field: z.literal("language"), value }),
  z.object({ field: z.literal("leadSource"), value }),
]);
export const audienceRuleLimit = 12;
export const definitionSchema = z.object({ match: z.enum(["AND", "OR"]), rules: z.array(rule).min(1).max(audienceRuleLimit) });
export const audienceSchema = z.object({ name: z.string().trim().min(1).max(80), definition: definitionSchema });

export async function createAudience(acting: ActiveMembership, input: z.infer<typeof audienceSchema>, id?: string) {
  requireCapability(acting, Capability.CRM_MANAGE);
  const organisationId = acting.organisationId;
  try {
    return await prisma.$transaction(async (tx) => {
      const audience = id
        ? await tx.growthAudience.update({ where: { id, organisationId }, data: input })
        : await tx.growthAudience.create({ data: { organisationId, ...input } });
      await writeAuditLog({ organisationId, actorUserId: acting.userId, action: id ? "growth.audience_updated" : "growth.audience_created", resourceType: "GrowthAudience", resourceId: audience.id }, tx);
      return audience.id;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ValidationError(["An audience with this name already exists."]);
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") throw new NotFoundError("Audience not found.");
    throw error;
  }
}

export async function listAudiences(acting: ActiveMembership, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.growthAudience.findMany({
    where: { organisationId: acting.organisationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20, take: 21, select: { id: true, name: true },
  });
}

function audienceWhere(organisationId: string, definition: z.infer<typeof definitionSchema>): Prisma.ContactWhereInput {
  const clauses = definition.rules.map((rule): Prisma.ContactWhereInput => {
    switch (rule.field) {
      case "tag": return { tags: { has: rule.value } };
      case "status": return { status: rule.value };
      case "language": return { language: { equals: rule.value, mode: "insensitive" } };
      case "leadSource": return { leadSource: { equals: rule.value, mode: "insensitive" } };
    }
  });
  return { organisationId, deletedAt: null, [definition.match]: clauses };
}

export async function countAudienceMatches(acting: ActiveMembership, definition: z.infer<typeof definitionSchema>) {
  requireCapability(acting, Capability.CRM_VIEW);
  return prisma.contact.count({ where: audienceWhere(acting.organisationId, definitionSchema.parse(definition)) });
}

export async function previewAudience(acting: ActiveMembership, id: string, page: number) {
  requireCapability(acting, Capability.CRM_VIEW);
  const organisationId = acting.organisationId;
  const audience = await prisma.growthAudience.findUnique({ where: { id, organisationId } });
  if (!audience) throw new NotFoundError("Audience not found.");
  const definition = definitionSchema.parse(audience.definition);
  const where = audienceWhere(organisationId, definition);
  const [total, contacts] = await Promise.all([
    prisma.contact.count({ where }),
    prisma.contact.findMany({ where, skip: (page - 1) * 25, take: 25,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
      select: { id: true, firstName: true, lastName: true, status: true } }),
  ]);
  return { name: audience.name, definition, total, contacts };
}
