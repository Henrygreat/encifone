import { afterAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import type { ActiveMembership } from "@/core/tenancy";
import { getOrganisationSettings, registerOwner, updateOrganisationSettings } from "@/modules/identity/service";
import { updateOrganisationSettingsSchema } from "@/modules/identity/schemas";
import { createProject, getProject } from "@/modules/projects/service";
import { createWorkflowDefinition, triggerWorkflowExecution } from "@/modules/workflows/service";
import { executeWorkflowExecution } from "@/modules/workflows/engine";
import { membershipIdFor } from "../helpers/membership";
import { createAsset, updateAsset } from "@/modules/assets/service";
import { createTicket, updateTicket } from "@/modules/helpdesk/service";
import { createKnowledgeArticle, createKnowledgeCategory, updateKnowledgeArticle } from "@/modules/knowledge/service";
import { createServiceRequest, updateServiceRequest } from "@/modules/service-requests/service";
import { assignTeamMember, createDepartment, createTeam, createTimeEntry, listTeams, listWorkforceDirectory } from "@/modules/workforce/service";

vi.mock("@/workers/queue-client", () => ({
  enqueueSystemJob: vi.fn().mockResolvedValue({ id: "mock-job" }),
}));

const createdOrgIds: string[] = [];
const createdUserIds: string[] = [];

function uniqueEmail(prefix: string) {
  return `${prefix}-${randomUUID()}@test.clientos.invalid`;
}

async function freshOrgOwner(prefix: string): Promise<ActiveMembership> {
  const owner = await registerOwner({
    name: `${prefix} Owner`,
    email: uniqueEmail(prefix),
    password: "password123",
    organisationName: `${prefix} Org ${randomUUID()}`,
  });
  createdOrgIds.push(owner.organisationId);
  createdUserIds.push(owner.userId);

  return {
    userId: owner.userId,
    organisationId: owner.organisationId,
    role: "ORGANISATION_OWNER",
    membershipId: await membershipIdFor(owner.userId, owner.organisationId),
  };
}

afterAll(async () => {
  await prisma.workflowExecution.deleteMany({ where: { organisationId: { in: createdOrgIds } } });
  await prisma.workflowDefinition.deleteMany({ where: { organisationId: { in: createdOrgIds } } });
  await prisma.projectMember.deleteMany({ where: { project: { organisationId: { in: createdOrgIds } } } });
  await prisma.project.deleteMany({ where: { organisationId: { in: createdOrgIds } } });
  await prisma.membership.deleteMany({ where: { organisationId: { in: createdOrgIds } } });
  await prisma.organisation.deleteMany({ where: { id: { in: createdOrgIds } } });
  await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
});

describe("Phase 3 tenant isolation", () => {
  it("records time against the task's project and rejects foreign or mismatched work", async () => {
    const owner = await freshOrgOwner("TimeOwner");
    const outsider = await freshOrgOwner("TimeOutsider");
    const project = await createProject(owner, { name: "Delivery", memberIds: [] });
    const otherProject = await createProject(owner, { name: "Other", memberIds: [] });
    const foreignProject = await createProject(outsider, { name: "Foreign", memberIds: [] });
    const task = await prisma.task.create({ data: { organisationId: owner.organisationId, projectId: project.id, title: "Delivery task" } });
    const input = { workDate: new Date(), minutes: 30 };
    await expect(createTimeEntry(owner, { ...input, taskId: task.id, projectId: otherProject.id })).rejects.toThrow();
    await expect(createTimeEntry(owner, { ...input, projectId: foreignProject.id })).rejects.toThrow("Project not found.");
    await expect(createTimeEntry(outsider, { ...input, taskId: task.id })).rejects.toThrow("Task not found.");
    await expect(createTimeEntry(owner, { ...input, taskId: task.id })).resolves.toMatchObject({
      organisationId: owner.organisationId, projectId: project.id, taskId: task.id, minutes: 30,
    });
  });
  it("scopes teams to the active organisation and returns only public staff fields", async () => {
    const owner = await freshOrgOwner("TeamOwner");
    const outsider = await freshOrgOwner("TeamOutsider");
    const department = await createDepartment(outsider, { name: "Foreign department" });
    await expect(createTeam(owner, { name: "Invalid team", departmentId: department.id })).rejects.toThrow("Department not found.");

    const team = await createTeam(owner, { name: "Delivery" });
    await expect(assignTeamMember(owner, team.id, outsider.membershipId)).rejects.toThrow("Team member not found.");
    await assignTeamMember(owner, team.id, owner.membershipId);
    const [listed] = await listTeams(owner);
    expect(Object.keys(listed.members[0].membership.user).sort()).toEqual(["email", "name"]);
    const [member] = await listWorkforceDirectory(owner);
    expect(Object.keys(member).sort()).toEqual(["id", "membershipProfile", "role", "teamMemberships", "user"]);
    await expect(listTeams(outsider)).resolves.toEqual([]);
  });
  it("allows a restricted member to view the active organisation profile without editing it", async () => {
    const owner = await freshOrgOwner("ProfileOwner");
    const other = await freshOrgOwner("ProfileOther");
    const member = await prisma.membership.create({
      data: { userId: other.userId, organisationId: owner.organisationId, role: "OPERATIONS_MANAGER" },
    });
    const membership: ActiveMembership = {
      membershipId: member.id, userId: member.userId, organisationId: member.organisationId, role: member.role,
    };
    const input = updateOrganisationSettingsSchema.parse({
      companyRegistrationNumber: " 01234 ",
      businessAddress: " 20 Test Street\nLondon ",
    });
    await updateOrganisationSettings(owner, input);
    await expect(getOrganisationSettings(membership)).resolves.toMatchObject({
      companyRegistrationNumber: "01234", businessAddress: "20 Test Street\nLondon", canEdit: false,
    });
    await expect(updateOrganisationSettings(membership, { businessAddress: "Unauthorised" })).rejects.toThrow(/permission/i);
    await expect(getOrganisationSettings(owner)).resolves.toMatchObject({ businessAddress: "20 Test Street\nLondon" });
    await expect(getOrganisationSettings(other)).resolves.toMatchObject({ businessAddress: null });
    await updateOrganisationSettings(owner, updateOrganisationSettingsSchema.parse({ businessAddress: " " }));
    await expect(getOrganisationSettings(owner)).resolves.toMatchObject({ businessAddress: null, companyRegistrationNumber: "01234" });
  });
  it("rejects foreign links on operations records and enforces write permissions", async () => {
    const owner = await freshOrgOwner("OperationsOwner");
    const outsider = await freshOrgOwner("OperationsOutsider");
    const client = await prisma.client.create({ data: { organisationId: owner.organisationId, name: "Local client" } });
    const foreign = await prisma.client.create({ data: { organisationId: outsider.organisationId, name: "Foreign client" } });
    const category = await createKnowledgeCategory(outsider, { name: "Foreign category" });
    const articleInput = { title: "Checklist", slug: "checklist", content: "Follow these steps", tags: [] };
    const assetInput = { name: "Laptop", reference: "LAP-001", type: "Hardware" };
    await expect(createKnowledgeArticle(owner, { ...articleInput, categoryId: category.id })).rejects.toThrow("Knowledge category not found");
    await expect(createAsset(owner, { ...assetInput, clientId: foreign.id })).rejects.toThrow("Client not found");
    await expect(createServiceRequest(owner, { title: "Setup", clientId: foreign.id })).rejects.toThrow("Client not found");
    await expect(createTicket(owner, { subject: "Fault", clientId: foreign.id })).rejects.toThrow("Client not found");
    const article = await createKnowledgeArticle(owner, articleInput);
    const asset = await createAsset(owner, assetInput);
    const request = await createServiceRequest(owner, { title: "Setup", clientId: client.id });
    const ticket = await createTicket(owner, { subject: "Fault", clientId: client.id });
    await expect(updateKnowledgeArticle(owner, article.id, { categoryId: category.id })).rejects.toThrow("Knowledge category not found");
    await expect(updateAsset(owner, asset.id, { assignedMembershipId: outsider.membershipId })).rejects.toThrow("Membership not found");
    await expect(updateServiceRequest(owner, request.id, { clientId: foreign.id })).rejects.toThrow("Client not found");
    await expect(updateTicket(owner, ticket.id, { assignedMembershipId: outsider.membershipId })).rejects.toThrow("Membership not found");
    await expect(updateAsset(outsider, asset.id, { status: "RETIRED" })).rejects.toThrow("Asset not found");
    await expect(updateAsset({ ...owner, role: "READ_ONLY_AUDITOR" }, asset.id, { status: "RETIRED" })).rejects.toThrow();
  });
  it("rejects reading a project from another organisation", async () => {
    const orgA = await freshOrgOwner("Phase3ProjA");
    const orgB = await freshOrgOwner("Phase3ProjB");

    const project = await createProject(orgA, {
      name: `Cross Org Project ${randomUUID()}`,
      memberIds: [],
    });

    await expect(getProject(orgB, project.id)).rejects.toThrow(/project not found/i);
  });

  it("rejects triggering a workflow from another organisation", async () => {
    const orgA = await freshOrgOwner("Phase3FlowA");
    const orgB = await freshOrgOwner("Phase3FlowB");

    const flow = await createWorkflowDefinition(orgA, {
      name: `Org A Workflow ${randomUUID()}`,
      triggerEvent: "service_request.created",
      actions: [{ type: "create_project", name: "Generated project" }],
    });

    await expect(
      triggerWorkflowExecution(orgB, flow.id, `idem-${randomUUID()}`, { source: "cross-org" })
    ).rejects.toThrow(/workflow not found/i);
  });

  it("fails a queued status change when the service request belongs to another organisation", async () => {
    const owner = await freshOrgOwner("WorkflowOwner");
    const outsider = await freshOrgOwner("WorkflowOutsider");
    const client = await prisma.client.create({ data: { organisationId: outsider.organisationId, name: "Foreign client" } });
    const request = await createServiceRequest(outsider, { title: "Foreign request", clientId: client.id });
    const flow = await createWorkflowDefinition(owner, {
      name: "Update request status",
      triggerEvent: "service_request.created",
      actions: [{ type: "update_service_request_status", params: { serviceRequestId: request.id, status: "RESOLVED" } }],
    });
    const execution = await triggerWorkflowExecution(owner, flow.id, randomUUID(), {});

    await expect(executeWorkflowExecution(execution.id)).rejects.toThrow("Service request not found in this organisation.");
    await expect(prisma.workflowExecution.findUniqueOrThrow({ where: { id: execution.id } }))
      .resolves.toMatchObject({ status: "FAILED" });
    await expect(prisma.serviceRequest.findUniqueOrThrow({ where: { id: request.id } }))
      .resolves.toMatchObject({ status: request.status });
  });
});

describe("Phase 3 workflow idempotency", () => {
  it("creates one execution row for repeated trigger calls with the same idempotency key", async () => {
    const acting = await freshOrgOwner("Phase3Idem");

    const flow = await createWorkflowDefinition(acting, {
      name: `Idempotent Workflow ${randomUUID()}`,
      triggerEvent: "task.created",
      actions: [{ type: "create_notification", recipientMembershipId: acting.membershipId, title: "Task created" }],
    });

    const key = `idempotency-${randomUUID()}`;
    const first = await triggerWorkflowExecution(acting, flow.id, key, { taskName: "First" });
    const second = await triggerWorkflowExecution(acting, flow.id, key, { taskName: "Second" });

    expect(second.id).toBe(first.id);

    const count = await prisma.workflowExecution.count({
      where: {
        workflowDefinitionId: flow.id,
        idempotencyKey: key,
      },
    });
    expect(count).toBe(1);
  });
});
