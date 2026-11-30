import { NextResponse } from "next/server";
import { z } from "zod";
import { Capability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { errorResponse, NotFoundError, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";

const attachmentSchema = z.object({
  kind: z.enum(["projects", "tasks"]),
  id: z.string().cuid(),
  label: z.string().trim().min(1).max(200),
  url: z.string().trim().max(2048).pipe(z.url({ protocol: /^https$/ })),
});

export async function POST(request: Request) {
  try {
    const acting = await requireActiveMembership();
    const { kind, id, ...input } = await parseJsonBody(request, attachmentSchema);
    const project = kind === "projects";
    requireCapability(acting, project ? Capability.PROJECT_MANAGE : Capability.TASK_MANAGE);
    const where = { id, organisationId: acting.organisationId };
    const parent = project
      ? await prisma.project.findFirst({ where: { ...where, archivedAt: null }, select: { id: true } })
      : await prisma.task.findFirst({ where: { ...where, deletedAt: null }, select: { id: true } });
    if (!parent) throw new NotFoundError("The work item was not found.");
    const attachment = await prisma.workAttachment.create({
      data: { ...input, organisationId: acting.organisationId, ...(project ? { projectId: id } : { taskId: id }) },
    });
    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
