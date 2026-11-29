import { Prisma, WorkflowExecutionStatus } from "@prisma/client";
import { writeAuditLog } from "@/core/audit";
import { Capability, roleHasCapability } from "@/core/permissions";
import { prisma } from "@/lib/prisma";
import { calculateLeadScore } from "@/modules/intelligence/lead-scoring";
import { recomputeProjectProgress } from "@/modules/projects/service";

interface WorkflowAction {
  type: string;
  params?: Record<string, unknown>;
}

async function runAction(organisationId: string, executionId: string, payload: Record<string, unknown> | null, action: WorkflowAction) {
  switch (action.type) {
    case "rescore_lead": {
      const leadId = action.params?.leadId ?? payload?.leadId;
      if (typeof leadId !== "string" || !leadId || leadId.length > 64) throw new Error("A valid lead ID is required.");
      // Use the original attributed trigger, never an actor supplied in the payload.
      const trigger = await prisma.auditLog.findFirst({
        where: { organisationId, resourceType: "WorkflowExecution", resourceId: executionId, action: "workflow.execution_triggered" },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { actorUserId: true },
      });
      const membership = trigger?.actorUserId && await prisma.membership.findFirst({
        where: { organisationId, userId: trigger.actorUserId, status: "ACTIVE" }, select: { role: true },
      });
      if (!membership || !roleHasCapability(membership.role, Capability.CRM_MANAGE) ||
          !roleHasCapability(membership.role, Capability.WORKFLOW_MANAGE)) {
        throw new Error("The workflow initiator cannot manage leads.");
      }
      const where = { id: leadId, organisationId, deletedAt: null };
      const lead = await prisma.lead.findFirst({ where });
      if (!lead) throw new Error("Lead not found in this organisation.");
      const { score } = calculateLeadScore(lead);
      const saved = await prisma.lead.updateMany({ where: { ...where, updatedAt: lead.updatedAt }, data: { score } });
      if (saved.count !== 1) throw new Error("Lead changed during scoring. Retry with current data.");
      return { leadId, score };
    }
    case "create_task": {
      const title = String(action.params?.title ?? "Workflow task");
      const projectId = typeof action.params?.projectId === "string" ? action.params.projectId : null;
      if (projectId && !await prisma.project.findFirst({ where: { id: projectId, organisationId }, select: { id: true } })) {
        throw new Error("Project not found in this organisation.");
      }
      const task = await prisma.task.create({
        data: {
          organisationId,
          projectId,
          title,
          description: typeof action.params?.description === "string" ? action.params.description : undefined,
          status: "TODO",
          priority: "MEDIUM",
        },
      });
      if (projectId) await recomputeProjectProgress(projectId);
      return { taskId: task.id };
    }
    case "create_project": {
      const name = String(action.params?.name ?? payload?.projectName ?? "Workflow project");
      const project = await prisma.project.create({
        data: {
          organisationId,
          name,
          status: "DRAFT",
          priority: "MEDIUM",
          health: "ON_TRACK",
        },
      });
      return { projectId: project.id };
    }
    case "create_notification": {
      const recipientMembershipId = typeof action.params?.recipientMembershipId === "string" ? action.params.recipientMembershipId : null;
      if (!recipientMembershipId) return { skipped: "missing recipientMembershipId" };
      if (!await prisma.membership.findFirst({ where: { id: recipientMembershipId, organisationId, status: "ACTIVE" }, select: { id: true } })) {
        throw new Error("Recipient not found in this organisation.");
      }
      const title = String(action.params?.title ?? "Workflow update");
      const body = typeof action.params?.body === "string" ? action.params.body : null;
      await prisma.notification.create({
        data: {
          organisationId,
          recipientType: "MEMBERSHIP",
          recipientMembershipId,
          type: "GENERAL",
          title,
          body,
        },
      });
      return { notified: recipientMembershipId };
    }
    case "update_service_request_status": {
      const serviceRequestId = typeof action.params?.serviceRequestId === "string" ? action.params.serviceRequestId : null;
      const status = typeof action.params?.status === "string" ? action.params.status : null;
      if (!serviceRequestId || !status) return { skipped: "missing serviceRequestId/status" };
      const result = await prisma.serviceRequest.updateMany({
        where: { id: serviceRequestId, organisationId },
        data: { status: status as never },
      });
      if (result.count === 0) throw new Error("Service request not found in this organisation.");
      return { serviceRequestId, status };
    }
    default:
      return { skipped: `unsupported action type ${action.type}` };
  }
}

export async function executeWorkflowExecution(executionId: string) {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: { workflowDefinition: true },
  });

  if (!execution) return;
  if (execution.workflowDefinition.organisationId !== execution.organisationId) throw new Error("Workflow organisation mismatch.");
  if (execution.status === WorkflowExecutionStatus.SUCCEEDED) return;

  const now = new Date();
  await prisma.workflowExecution.update({
    where: { id: executionId },
    data: {
      status: WorkflowExecutionStatus.RUNNING,
      startedAt: execution.startedAt ?? now,
      attemptCount: { increment: 1 },
      lastError: null,
    },
  });

  const actions = (execution.workflowDefinition.actions as unknown as WorkflowAction[]) ?? [];
  const payload = (execution.payload as Record<string, unknown> | null) ?? null;

  try {
    if (execution.workflowDefinition.status !== "ACTIVE" && actions.some((action) => action.type === "rescore_lead")) {
      throw new Error("Lead scoring workflow is disabled.");
    }
    const results: Array<Record<string, unknown>> = [];
    for (const action of actions) {
      results.push(await runAction(execution.organisationId, execution.id, payload, action));
    }

    await prisma.workflowExecution.update({
      where: { id: executionId },
      data: {
        status: WorkflowExecutionStatus.SUCCEEDED,
        finishedAt: new Date(),
        payload: {
          ...(payload ?? {}),
          _results: results,
        } as Prisma.InputJsonValue,
      },
    });

    await writeAuditLog({
      organisationId: execution.organisationId,
      actorUserId: null,
      action: "workflow.execution_succeeded",
      resourceType: "WorkflowExecution",
      resourceId: executionId,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Workflow execution failed.";
    await prisma.workflowExecution.update({
      where: { id: executionId },
      data: {
        status: WorkflowExecutionStatus.FAILED,
        lastError: message,
        finishedAt: new Date(),
      },
    });

    await writeAuditLog({
      organisationId: execution.organisationId,
      actorUserId: null,
      action: "workflow.execution_failed",
      resourceType: "WorkflowExecution",
      resourceId: executionId,
      metadata: { message },
    });

    throw error;
  }
}
