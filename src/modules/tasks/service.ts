import { Prisma, TaskStatus } from "@prisma/client";
import { writeAuditLog } from "@/core/audit";
import { Capability } from "@/core/permissions";
import type { ActiveMembership } from "@/core/tenancy";
import { NotFoundError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireCapability } from "@/modules/operations/auth";
import { recomputeProjectProgress } from "@/modules/projects/service";
import type { CreateTaskInput, ListTasksQuery, UpdateTaskInput, taskDetailActionSchema } from "./schemas";
import type { z } from "zod";

async function assertTaskInOrg(organisationId: string, id: string) {
  const task = await prisma.task.findFirst({ where: { id, organisationId, deletedAt: null } });
  if (!task) throw new NotFoundError("Task not found.");
  return task;
}

async function assertProjectInOrg(organisationId: string, id: string) {
  const project = await prisma.project.findFirst({ where: { id, organisationId, archivedAt: null } });
  if (!project) throw new NotFoundError("Project not found.");
}

async function assertMembershipInOrg(organisationId: string, id: string) {
  const membership = await prisma.membership.findFirst({ where: { id, organisationId } });
  if (!membership) throw new NotFoundError("Team member not found.");
}

async function upsertTaskLabels(taskId: string, organisationId: string, labels: string[], tx: Prisma.TransactionClient) {
  await tx.taskToLabel.deleteMany({ where: { taskId } });
  if (labels.length === 0) return;

  const ids: string[] = [];
  for (const name of labels) {
    const label = await tx.taskLabel.upsert({
      where: { organisationId_name: { organisationId, name } },
      update: {},
      create: { organisationId, name },
      select: { id: true },
    });
    ids.push(label.id);
  }

  await tx.taskToLabel.createMany({
    data: ids.map((labelId) => ({ taskId, labelId })),
    skipDuplicates: true,
  });
}

export async function listTasks(acting: ActiveMembership, query: ListTasksQuery) {
  requireCapability(acting, Capability.TASK_VIEW);

  const where: Prisma.TaskWhereInput = {
    organisationId: acting.organisationId,
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.projectId ? { projectId: query.projectId } : {}),
    ...(query.assignedToMe ? { assignees: { some: { membershipId: acting.membershipId } } } : {}),
    ...(query.overdueOnly ? { dueDate: { lt: new Date() }, status: { not: TaskStatus.DONE } } : {}),
    ...(query.search
      ? { OR: [{ title: { contains: query.search, mode: "insensitive" } }, { description: { contains: query.search, mode: "insensitive" } }] }
      : {}),
  };

  const [items, counts] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        project: { select: { id: true, name: true } },
        assignees: { include: { membership: { select: { id: true, user: { select: { name: true, email: true } } } } } },
        labels: { include: { label: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.task.groupBy({ by: ["status"], where, _count: { _all: true } }),
  ]);
  const total = counts.reduce((sum, item) => sum + item._count._all, 0);

  return {
    items,
    total,
    countsByStatus: Object.fromEntries(counts.map((item) => [item.status, item._count._all])),
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(total / query.pageSize) || 1,
  };
}

export async function createTask(acting: ActiveMembership, input: CreateTaskInput) {
  requireCapability(acting, Capability.TASK_MANAGE);

  const parent = input.parentTaskId ? await assertTaskInOrg(acting.organisationId, input.parentTaskId) : null;
  const projectId = input.projectId ?? parent?.projectId;
  if (projectId) await assertProjectInOrg(acting.organisationId, projectId);
  for (const assigneeId of input.assigneeIds) await assertMembershipInOrg(acting.organisationId, assigneeId);

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        organisationId: acting.organisationId,
        projectId,
        parentTaskId: input.parentTaskId,
        createdByMembershipId: acting.membershipId,
        title: input.title,
        description: input.description,
        status: input.status,
        completedAt: input.status === TaskStatus.DONE ? new Date() : undefined,
        priority: input.priority,
        startDate: input.startDate,
        dueDate: input.dueDate,
        estimatedMinutes: input.estimatedMinutes,
        approvalRequired: input.approvalRequired ?? false,
        recurrenceRule: input.recurrenceRule,
        isRecurring: Boolean(input.recurrenceRule && input.status !== TaskStatus.DONE),
      },
    });

    if (input.assigneeIds.length > 0) {
      await tx.taskAssignee.createMany({
        data: input.assigneeIds.map((membershipId) => ({ taskId: created.id, membershipId })),
        skipDuplicates: true,
      });
    }

    await upsertTaskLabels(created.id, acting.organisationId, input.labels, tx);
    return created;
  });

  if (task.projectId) await recomputeProjectProgress(task.projectId);

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "task.created",
    resourceType: "Task",
    resourceId: task.id,
  });

  return task;
}

export async function updateTask(acting: ActiveMembership, id: string, input: UpdateTaskInput) {
  requireCapability(acting, Capability.TASK_MANAGE);

  if (input.projectId) await assertProjectInOrg(acting.organisationId, input.projectId);
  for (const assigneeId of input.assigneeIds ?? []) await assertMembershipInOrg(acting.organisationId, assigneeId);

  const { assigneeIds, labels, recurrenceRule, ...rest } = input;

  const { task, previousProjectId } = await prisma.$transaction(async (tx) => {
    const [existing] = await tx.$queryRaw<{ status: TaskStatus; completedAt: Date | null; projectId: string | null }[]>`
      SELECT status, "completedAt", "projectId" FROM "Task"
      WHERE id = ${id} AND "organisationId" = ${acting.organisationId} AND "deletedAt" IS NULL
      FOR UPDATE
    `;
    if (!existing) throw new NotFoundError("Task not found.");
    const updated = await tx.task.update({
      where: { id },
      data: {
        ...rest,
        recurrenceRule,
        isRecurring: recurrenceRule === undefined ? undefined : Boolean(recurrenceRule && (existing.status !== TaskStatus.DONE || input.status !== TaskStatus.DONE)),
        completedAt: input.status === TaskStatus.DONE ? existing.completedAt ?? new Date() : input.status ? null : undefined,
      },
    });

    if (assigneeIds) {
      await tx.taskAssignee.deleteMany({ where: { taskId: id } });
      if (assigneeIds.length > 0) {
        await tx.taskAssignee.createMany({
          data: assigneeIds.map((membershipId) => ({ taskId: id, membershipId })),
          skipDuplicates: true,
        });
      }
    }

    if (labels) {
      await upsertTaskLabels(id, acting.organisationId, labels, tx);
    }

    if (input.status === TaskStatus.DONE && existing.status !== TaskStatus.DONE &&
        updated.isRecurring && (updated.recurrenceRule === "DAILY" || updated.recurrenceRule === "WEEKLY")) {
      const claimed = await tx.task.updateMany({ where: { id, isRecurring: true }, data: { isRecurring: false } });
      if (claimed.count) {
        const [assignees, previousLabels, checklist] = await Promise.all([
          tx.taskAssignee.findMany({ where: { taskId: id }, select: { membershipId: true } }),
          tx.taskToLabel.findMany({ where: { taskId: id }, select: { labelId: true } }),
          tx.taskChecklistItem.findMany({ where: { taskId: id }, select: { label: true, position: true } }),
        ]);
        const nextDue = new Date(updated.dueDate ?? updated.completedAt ?? new Date());
        const interval = updated.recurrenceRule === "DAILY" ? 1 : 7;
        nextDue.setUTCDate(nextDue.getUTCDate() + interval);
        const nextStart = updated.startDate && new Date(updated.startDate);
        nextStart?.setUTCDate(nextStart.getUTCDate() + interval);
        await tx.task.create({
          data: {
            organisationId: acting.organisationId,
            projectId: updated.projectId,
            parentTaskId: updated.parentTaskId,
            createdByMembershipId: acting.membershipId,
            title: updated.title,
            description: updated.description,
            priority: updated.priority,
            approvalRequired: updated.approvalRequired,
            estimatedMinutes: updated.estimatedMinutes,
            startDate: nextStart,
            dueDate: nextDue,
            isRecurring: true,
            recurrenceRule: updated.recurrenceRule,
            assignees: { createMany: { data: assignees } },
            labels: { createMany: { data: previousLabels } },
            checklistItems: { createMany: { data: checklist } },
          },
        });
        return { task: { ...updated, isRecurring: false }, previousProjectId: existing.projectId };
      }
    }
    return { task: updated, previousProjectId: existing.projectId };
  });

  if (task.projectId) await recomputeProjectProgress(task.projectId);
  if (previousProjectId && previousProjectId !== task.projectId) await recomputeProjectProgress(previousProjectId);

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "task.updated",
    resourceType: "Task",
    resourceId: id,
    metadata: { fields: Object.keys(input) },
  });

  return task;
}

export async function archiveTask(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.TASK_MANAGE);

  const existing = await assertTaskInOrg(acting.organisationId, id);
  const task = await prisma.task.update({ where: { id }, data: { deletedAt: new Date() } });
  if (existing.projectId) await recomputeProjectProgress(existing.projectId);

  await writeAuditLog({
    organisationId: acting.organisationId,
    actorUserId: acting.userId,
    action: "task.archived",
    resourceType: "Task",
    resourceId: id,
  });

  return task;
}

export async function getTask(acting: ActiveMembership, id: string) {
  requireCapability(acting, Capability.TASK_VIEW);
  const task = await prisma.task.findFirst({
    where: { id, organisationId: acting.organisationId, deletedAt: null },
    include: {
      assignees: { include: { membership: { select: { user: { select: { name: true, email: true } } } } } },
      project: { select: { id: true, name: true, client: { select: { name: true } } } },
      subtasks: {
        where: { organisationId: acting.organisationId, deletedAt: null },
        select: { id: true, title: true, status: true },
      },
      checklistItems: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      comments: { where: { organisationId: acting.organisationId }, orderBy: { createdAt: "asc" } },
      attachments: { where: { organisationId: acting.organisationId }, select: { id: true, label: true, url: true }, orderBy: { createdAt: "desc" } },
      timeEntries: {
        where: { organisationId: acting.organisationId, membershipId: acting.membershipId },
        select: { id: true, minutes: true, workDate: true },
        orderBy: { workDate: "desc" },
      },
    },
  });
  if (!task) throw new NotFoundError("Task not found.");
  return task;
}

export async function updateTaskDetails(acting: ActiveMembership, taskId: string, input: z.infer<typeof taskDetailActionSchema>) {
  requireCapability(acting, Capability.TASK_MANAGE);
  await assertTaskInOrg(acting.organisationId, taskId);
  if (input.action === "comment") {
    return prisma.taskComment.create({
      data: { taskId, organisationId: acting.organisationId, authorId: acting.membershipId, body: input.body },
    });
  }
  if (input.action === "checklist") {
    return prisma.taskChecklistItem.create({ data: { taskId, label: input.label } });
  }
  const result = await prisma.taskChecklistItem.updateMany({
    where: { id: input.id, taskId },
    data: { isDone: input.isDone },
  });
  if (!result.count) throw new NotFoundError("Checklist item not found.");
  return result;
}

export async function getMyWorkSummary(acting: ActiveMembership) {
  requireCapability(acting, Capability.TASK_VIEW);

  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);

  const assignedFilter: Prisma.TaskWhereInput = {
    organisationId: acting.organisationId,
    deletedAt: null,
    assignees: { some: { membershipId: acting.membershipId } },
  };

  const [assigned, dueToday, upcoming, overdue, blocked, awaitingApproval, recentActivity] = await Promise.all([
    prisma.task.count({ where: assignedFilter }),
    prisma.task.count({ where: { ...assignedFilter, dueDate: { gte: start, lt: end }, status: { not: TaskStatus.DONE } } }),
    prisma.task.count({ where: { ...assignedFilter, dueDate: { gte: end }, status: { not: TaskStatus.DONE } } }),
    prisma.task.count({ where: { ...assignedFilter, dueDate: { lt: now }, status: { not: TaskStatus.DONE } } }),
    prisma.task.count({ where: { ...assignedFilter, status: TaskStatus.BLOCKED } }),
    prisma.task.count({ where: { ...assignedFilter, status: TaskStatus.APPROVAL_PENDING } }),
    prisma.task.findMany({
      where: assignedFilter,
      orderBy: { updatedAt: "desc" },
      take: 10,
      select: { id: true, title: true, status: true, dueDate: true, updatedAt: true, project: { select: { id: true, name: true } } },
    }),
  ]);

  return { assigned, dueToday, upcoming, overdue, blocked, awaitingApproval, recentActivity };
}
