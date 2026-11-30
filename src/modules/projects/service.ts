import { Prisma, ProjectStatus } from "@prisma/client";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError } from "@/lib/api-errors";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";
import type { CreateProjectInput, ListProjectsQuery, UpdateProjectInput } from "./schemas";

async function assertProjectLinks(organisationId: string, input: UpdateProjectInput) {
  const checks = await Promise.all([
    input.clientId ? prisma.client.findFirst({ where: { id: input.clientId, organisationId, deletedAt: null } }) : undefined,
    input.companyId && prisma.company.findFirst({ where: { id: input.companyId, organisationId } }),
    input.primaryContactId && prisma.contact.findFirst({ where: { id: input.primaryContactId, organisationId } }),
    input.sourceProposalId && prisma.proposal.findFirst({ where: { id: input.sourceProposalId, organisationId } }),
    input.sourceContractId && prisma.contract.findFirst({ where: { id: input.sourceContractId, organisationId } }),
    input.sourceServiceItemId && prisma.serviceItem.findFirst({ where: { id: input.sourceServiceItemId, organisationId } }),
  ]);
  if (checks.includes(null)) throw new NotFoundError("A linked record was not found.");
}

async function assertMembershipInOrg(organisationId: string, membershipId: string) {
  const member = await prisma.membership.findFirst({ where: { id: membershipId, organisationId } });
  if (!member) throw new NotFoundError("Team member not found.");
}

async function assertProjectInOrg(organisationId: string, id: string) {
  const project = await prisma.project.findFirst({ where: { id, organisationId, archivedAt: null } });
  if (!project) throw new NotFoundError("Project not found.");
  return project;
}

export async function listProjects(acting: ActiveMembership, query: ListProjectsQuery) {
  requireCapability(acting, Capability.PROJECT_VIEW);

  const where: Prisma.ProjectWhereInput = {
    organisationId: acting.organisationId,
    archivedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.health ? { health: query.health } : {}),
    ...(query.clientId ? { clientId: query.clientId } : {}),
    ...(query.search
      ? { OR: [{ name: { contains: query.search, mode: "insensitive" } }, { description: { contains: query.search, mode: "insensitive" } }] }
      : {}),
  };

  const [items, counts] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
        projectManager: { select: { id: true, user: { select: { name: true, email: true } } } },
        _count: { select: { tasks: true, milestones: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.project.groupBy({ by: ["status"], where, _count: { _all: true } }),
  ]);
  const total = counts.reduce((sum, item) => sum + item._count._all, 0);
  const taskCounts = items.length ? await prisma.task.groupBy({
    by: ["projectId", "status"],
    where: { organisationId: acting.organisationId, deletedAt: null, projectId: { in: items.map(({ id }) => id) } },
    _count: { _all: true },
  }) : [];

  return {
    items: items.map((item) => {
      const groups = taskCounts.filter(({ projectId }) => projectId === item.id);
      const taskTotal = groups.reduce((sum, group) => sum + group._count._all, 0);
      const completed = groups.find(({ status }) => status === "DONE")?._count._all ?? 0;
      return { ...item, progressPercent: progress(taskTotal, completed) };
    }),
    total,
    countsByStatus: Object.fromEntries(counts.map((item) => [item.status, item._count._all])),
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize) || 1,
  };
}

export async function getProject(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.PROJECT_VIEW);

  const project = await prisma.project.findFirst({
    where: { id, organisationId: acting.organisationId },
    include: {
      client: { select: { id: true, name: true } },
      company: { select: { id: true, name: true } },
      primaryContact: { select: { id: true, firstName: true, lastName: true } },
      projectManager: { select: { id: true, user: { select: { name: true, email: true } } } },
      members: {
        include: { membership: { select: { id: true, user: { select: { name: true, email: true } }, role: true } } },
      },
      milestones: { where: { organisationId: acting.organisationId }, orderBy: { dueDate: "asc" } },
      attachments: { where: { organisationId: acting.organisationId }, select: { id: true, label: true, url: true }, orderBy: { createdAt: "desc" } },
      tasks: {
        where: { organisationId: acting.organisationId, deletedAt: null },
        select: { id: true, title: true, status: true },
        orderBy: { createdAt: "desc" },
      },
      timeEntries: {
        where: { organisationId: acting.organisationId, membershipId: acting.membershipId },
        select: { id: true, minutes: true, workDate: true },
        orderBy: { workDate: "desc" },
      },
      risksIssues: { orderBy: { createdAt: "desc" } },
      notes: { orderBy: { createdAt: "desc" }, take: 50 },
      _count: { select: { tasks: true, serviceRequests: true, timeEntries: true } },
    },
  });
  if (!project) throw new NotFoundError("Project not found.");
  const completed = project.tasks.filter(({ status }) => status === "DONE").length;
  return { ...project, progressPercent: progress(project.tasks.length, completed) };
}

export async function createProject(acting: ActiveMembership, input: CreateProjectInput) {
  requireCapability(acting, Capability.PROJECT_MANAGE);
  await assertProjectLinks(acting.organisationId, input);

  if (input.projectManagerId) await assertMembershipInOrg(acting.organisationId, input.projectManagerId);
  for (const memberId of input.memberIds) await assertMembershipInOrg(acting.organisationId, memberId);

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        organisationId: acting.organisationId,
        clientId: input.clientId,
        companyId: input.companyId,
        primaryContactId: input.primaryContactId,
        sourceProposalId: input.sourceProposalId,
        sourceContractId: input.sourceContractId,
        sourceServiceItemId: input.sourceServiceItemId,
        name: input.name,
        description: input.description,
        status: input.status ?? ProjectStatus.DRAFT,
        priority: input.priority,
        health: input.health,
        startDate: input.startDate,
        dueDate: input.dueDate,
        budgetMinor: input.budgetMinor,
        estimatedCostMinor: input.estimatedCostMinor,
        currency: input.currency,
        projectManagerId: input.projectManagerId,
        isClientVisible: input.isClientVisible ?? false,
      },
    });

    if (input.memberIds.length > 0) {
      await tx.projectMember.createMany({
        data: input.memberIds.map((membershipId) => ({ projectId: created.id, membershipId })),
        skipDuplicates: true,
      });
    }

    return created;
  });

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "project.created",
    resourceType: "Project",
    resourceId: project.id,
  });

  return project;
}

export async function updateProject(acting: ActiveMembership, id: string, input: UpdateProjectInput) {
  requireCapability(acting, Capability.PROJECT_MANAGE);
  await assertProjectInOrg(acting.organisationId, id);
  await assertProjectLinks(acting.organisationId, input);

  if (input.projectManagerId) await assertMembershipInOrg(acting.organisationId, input.projectManagerId);
  if (input.memberIds) {
    for (const memberId of input.memberIds) await assertMembershipInOrg(acting.organisationId, memberId);
  }

  const { memberIds, ...rest } = input;

  const project = await prisma.$transaction(async (tx) => {
    const updated = await tx.project.update({ where: { id }, data: rest });
    if (memberIds) {
      await tx.projectMember.deleteMany({ where: { projectId: id } });
      if (memberIds.length > 0) {
        await tx.projectMember.createMany({
          data: memberIds.map((membershipId) => ({ projectId: id, membershipId })),
          skipDuplicates: true,
        });
      }
    }
    return updated;
  });

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "project.updated",
    resourceType: "Project",
    resourceId: id,
    metadata: { fields: Object.keys(input) },
  });

  return project;
}

export async function addMilestone(acting: ActiveMembership, projectId: string, input: { title: string; dueDate?: Date }) {
  requireCapability(acting, Capability.PROJECT_MANAGE);
  await assertProjectInOrg(acting.organisationId, projectId);
  return prisma.projectMilestone.create({ data: { organisationId: acting.organisationId, projectId, ...input } });
}

export async function archiveProject(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.PROJECT_MANAGE);
  await assertProjectInOrg(acting.organisationId, id);

  const project = await prisma.project.update({
    where: { id },
    data: { status: ProjectStatus.ARCHIVED, archivedAt: new Date() },
  });

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "project.archived",
    resourceType: "Project",
    resourceId: id,
  });

  return project;
}

export async function recomputeProjectProgress(projectId: string) {
  const [total, completed] = await Promise.all([
    prisma.task.count({ where: { projectId, deletedAt: null } }),
    prisma.task.count({ where: { projectId, status: "DONE", deletedAt: null } }),
  ]);

  const progressPercent = progress(total, completed);
  await prisma.project.update({ where: { id: projectId }, data: { progressPercent } });
  return progressPercent;
}

function progress(total: number, completed: number) {
  return total ? Math.round((completed / total) * 100) : 0;
}
