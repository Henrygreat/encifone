import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { NAV_GROUPS } from "../../src/components/app-shell/nav-config";

test.use({ actionTimeout: 10_000 });

async function register(page: Page, name: string) {
  const email = `work-${randomUUID()}@test.clientos.invalid`;
  const password = "Local-recovery-test-pass1";
  const organisationName = `Delivery ${randomUUID().slice(0, 8)}`;
  const registration = await page.request.post("/api/v1/auth/register", { data: { email, password, name, organisationName } });
  expect(registration.status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: organisationName })).toBeVisible();
  return organisationName;
}

test("work management preserves real project and task changes across refresh and tenant switching", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const organisation = await register(page, "Delivery reviewer");
  const sidebar = (name: string) => page.getByRole("link", { name, exact: true }).first();
  await sidebar("Projects").click();
  await expect(page.getByRole("heading", { name: "Project records" })).toBeVisible();
  await expect(page.getByText("No projects yet.")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("projects-empty.png"), fullPage: true });
  await page.getByRole("button", { name: "New Project", exact: true }).click();
  await page.getByLabel("Project name").fill("Service rollout");
  await page.getByRole("button", { name: "Save project" }).click();
  await sidebar("Service rollout").click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  const projectPath = new URL(page.url()).pathname;
  const projectId = projectPath.split("/").at(-1);
  await page.getByRole("button", { name: "Edit project" }).click();
  await page.getByLabel("Project name").fill("Service rollout updated");
  await page.getByLabel("Delivery reviewer", { exact: true }).check();
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByRole("heading", { name: "Service rollout updated" })).toBeVisible();
  await page.getByLabel("Milestone title").fill("Readiness review");
  await page.getByRole("button", { name: "Add milestone" }).click();
  await expect(page.getByText(/Readiness review/)).toBeVisible();
  await page.getByLabel("Project task title").fill("Prepare runbook");
  await page.getByRole("button", { name: "Add project task" }).click();
  await expect(sidebar("Prepare runbook")).toBeVisible();
  await page.getByLabel("Link name").fill("Delivery notes");
  await page.getByLabel("HTTPS URL").fill("https://example.com/delivery");
  await page.getByRole("button", { name: "Add document link" }).click();
  await expect(sidebar("Delivery notes")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Team members · Delivery reviewer")).toBeVisible();
  await expect(page.getByText(/Readiness review/)).toBeVisible();
  await expect(sidebar("Prepare runbook")).toBeVisible();
  await expect(sidebar("Delivery notes")).toHaveAttribute("href", "https://example.com/delivery");
  await page.screenshot({ path: testInfo.outputPath("project-detail.png"), fullPage: true });
  await sidebar("Projects").click();
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(sidebar("Service rollout updated")).toBeVisible();

  await sidebar("Tasks").click();
  await expect(page.getByRole("heading", { name: "Task records" })).toBeVisible();
  await page.getByRole("button", { name: "New Task", exact: true }).click();
  await page.getByLabel("Task title").fill("Standalone handoff");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(sidebar("Standalone handoff")).toBeVisible();
  await sidebar("Standalone handoff").click();
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByLabel("Repeat on completion").selectOption("WEEKLY");
  await page.getByLabel("Due date").fill("2026-11-30");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("Repeats on completion · Weekly")).toBeVisible();
  await page.getByRole("button", { name: "Complete task" }).click();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await sidebar("Tasks").click();
  await expect(page.locator("li").filter({ hasText: "Standalone handoff" }).filter({ hasText: "2026-12-07" })).toBeVisible();
  await page.getByRole("button", { name: "New Task", exact: true }).click();
  await page.getByLabel("Task title").fill("Verify rollout");
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "Service rollout updated" });
  await page.getByLabel("Delivery reviewer", { exact: true }).check();
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(sidebar("Verify rollout")).toBeVisible();
  await page.getByRole("button", { name: "My tasks" }).click();
  await expect(sidebar("Verify rollout")).toBeVisible();
  await expect(sidebar("Standalone handoff")).toHaveCount(0);
  await page.getByRole("button", { name: "Kanban view" }).click();
  await expect(page.getByLabel("Task board")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("tasks-kanban.png"), fullPage: true });
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.getByLabel("Task board")).toHaveCount(0);
  await sidebar("Verify rollout").click();
  await expect(page).toHaveURL(/\/tasks\/[^/]+$/);
  const taskId = new URL(page.url()).pathname.split("/").at(-1);
  await page.getByRole("button", { name: "Edit task" }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("IN_PROGRESS");
  await page.getByLabel("Priority", { exact: true }).selectOption("HIGH");
  await page.getByRole("button", { name: "Save task" }).click();
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await page.getByLabel("Checklist item").fill("Review notes");
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Review notes").click();
  await expect(page.getByLabel("Review notes")).toBeChecked();
  await page.getByLabel("Comment", { exact: true }).fill("Reviewed during handoff.");
  await page.getByRole("button", { name: "Add comment" }).click();
  await expect(page.getByText("Reviewed during handoff.")).toBeVisible();
  await page.getByLabel("Link name").fill("Acceptance checklist");
  await page.getByLabel("HTTPS URL").fill("https://example.com/acceptance");
  await page.getByRole("button", { name: "Add attachment link" }).click();
  await expect(sidebar("Acceptance checklist")).toBeVisible();
  await page.getByLabel("Work date").fill("2026-11-30");
  await page.getByLabel("Minutes", { exact: true }).fill("60");
  await page.getByRole("button", { name: "Log time" }).click();
  await expect(page.getByText("2026-11-30 · 60 minutes")).toBeVisible();
  await page.getByRole("button", { name: "Complete task" }).click();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Done", { exact: true })).toBeVisible();
  await expect(page.getByText("High", { exact: true })).toBeVisible();
  await expect(page.getByText("Assignees · Delivery reviewer")).toBeVisible();
  await expect(page.getByLabel("Review notes")).toBeChecked();
  await expect(page.getByText("Reviewed during handoff.")).toBeVisible();
  await expect(sidebar("Acceptance checklist")).toHaveAttribute("href", "https://example.com/acceptance");
  await page.screenshot({ path: testInfo.outputPath("task-detail.png"), fullPage: true });
  await page.goto(projectPath);
  await expect(page.getByText("50% complete")).toBeVisible();
  await page.goto("/resource-planning");
  const billable = page.locator("div[data-slot='card']").filter({ hasText: "Billable hours" }).filter({ hasNotText: "Non-billable hours" });
  await expect(billable).toContainText("1.0");

  const empty = organisation + " second";
  expect((await page.request.post("/api/v1/organisations", { data: { name: empty } })).ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: organisation, exact: true }).click();
  await page.getByRole("menuitem", { name: empty, exact: true }).click();
  await sidebar("Tasks").click();
  await expect(page.getByText("No tasks yet.")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("tasks-empty.png"), fullPage: true });
  expect((await page.request.get("/api/v1/projects/" + projectId)).status()).toBe(404);
  expect((await page.request.get("/api/v1/tasks/" + taskId)).status()).toBe(404);
  expect((await page.request.post("/api/v1/tasks", { data: { title: "Cross-tenant task", projectId } })).status()).toBe(404);
  expect((await page.request.post("/api/v1/tasks", { data: { title: "Cross-tenant subtask", parentTaskId: taskId } })).status()).toBe(404);
  expect((await page.request.post("/api/v1/work-attachments", {
    data: { kind: "tasks", id: taskId, label: "External link", url: "https://example.com/file" },
  })).status()).toBe(404);

  await page.getByRole("button", { name: empty, exact: true }).click();
  await page.getByRole("menuitem", { name: organisation, exact: true }).click();
  await expect(page.getByRole("button", { name: organisation, exact: true })).toBeVisible();
  await sidebar("Projects").click();
  await page.getByLabel("Search projects").fill("No matching delivery");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("No projects match these filters.")).toBeVisible();
  await page.goto(projectPath);
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Archive project" }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.reload();
  await expect(page.getByText("No projects yet.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.screenshot({ path: testInfo.outputPath("projects-mobile.png"), fullPage: true });
});

test("read-only sales members can open workspaces and cannot mutate their records", async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const databaseUrl = process.env.DATABASE_URL ?? parse(readFileSync(".env")).DATABASE_URL;
  const localHosts = ["localhost", "127.0.0.1", "[::1]"];
  expect(localHosts).toContain(new URL(baseURL!).hostname);
  expect(localHosts).toContain(new URL(databaseUrl).hostname);
  await register(page, "Read-only reviewer");
  const members = await (await page.request.get("/api/v1/memberships")).json();
  const member = members.members.find((entry: { user: { name: string } }) => entry.user.name === "Read-only reviewer");
  expect(member).toBeDefined();
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  try {
    const result = await db.query('UPDATE "Membership" SET role = $1 WHERE id = $2 AND "organisationId" = $3', [
      "SALES_REPRESENTATIVE", member.id, members.organisationId,
    ]);
    expect(result.rowCount).toBe(1);
  } finally {
    await db.end();
  }
  for (const [kind, singular] of [["projects", "Project"], ["tasks", "Task"]]) {
    await page.goto("/" + kind);
    await expect(page.getByText("No " + kind + " yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "New " + singular, exact: true })).toHaveCount(0);
    const data = kind === "projects" ? { name: "Forbidden project" } : { title: "Forbidden task" };
    expect((await page.request.post("/api/v1/" + kind, { data })).status()).toBe(403);
  }
});

test("enabled navigation routes show workspace content beyond their page header", async ({ page }) => {
  test.setTimeout(180_000);
  await register(page, "Navigation reviewer");
  const routes = new Set(NAV_GROUPS.flatMap(({ items }) => items.flatMap(({ href }) => href ? [href] : [])));
  for (const route of routes) {
    await test.step(route, async () => {
      const response = await page.goto(route);
      expect(response?.ok(), route).toBe(true);
      expect(new URL(page.url()).pathname).toBe(route);
      const main = page.getByRole("main");
      await expect(main.getByRole("heading").first()).toBeVisible();
      await expect(main.getByText("This page couldn't load", { exact: false })).toHaveCount(0);
      const content = main.locator("button, input, table, ul, dl, h2, summary, a[href]:not(nav a), [data-slot='card']");
      await expect(content.filter({ visible: true }).first(), route).toBeVisible();
    });
  }
});
