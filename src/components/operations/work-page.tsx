import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { prisma } from "@/lib/prisma";
import { WorkWorkspace, type WorkKind } from "./work-workspace";

export async function WorkPage({ kind, id }: { kind: WorkKind; id?: string }) {
  const { role, organisationId } = await requireActiveMembership();
  const project = kind === "projects";
  const canView = roleHasCapability(role, project ? Capability.PROJECT_VIEW : Capability.TASK_VIEW);
  const canManage = canView && roleHasCapability(role, project ? Capability.PROJECT_MANAGE : Capability.TASK_MANAGE);
  const canManageTasks = roleHasCapability(role, Capability.TASK_MANAGE);
  const [members, options] = await Promise.all([
    canManage || (project && canView && canManageTasks)
      ? prisma.membership.findMany({
        where: { organisationId, status: "ACTIVE" },
        select: { id: true, user: { select: { name: true, email: true } } },
        orderBy: { user: { name: "asc" } },
      })
      : [],
    canManage && project
      ? prisma.client.findMany({ where: { organisationId, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } })
      : canManage
        ? prisma.project.findMany({ where: { organisationId, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } })
        : [],
  ]);

  return <WorkWorkspace key={organisationId + (id ?? "")} {...{
    kind, id, organisationId, canView, canManage, canManageTasks, options,
    members: members.map(({ id, user }) => ({ id, name: user.name || user.email })),
  }} />;
}
