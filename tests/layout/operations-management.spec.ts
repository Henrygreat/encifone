import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("operations modules provide working management even in an empty tenant", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const email = `operations-${randomUUID()}@test.clientos.invalid`;
  const password = "Local-operations-test-pass1";
  const organisationName = `Operations ${randomUUID().slice(0, 8)}`;
  const registration = await page.request.post("/api/v1/auth/register", {
    data: { email, password, name: "Operations reviewer", organisationName },
  });
  expect(registration.status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: organisationName })).toBeVisible();
  const client = await page.request.post("/api/v1/clients", { data: { name: "Operations client" } });
  expect(client.status()).toBe(201);

  const cases = [
    { route: "/knowledge-base", noun: "article", caption: "Title", name: "Hardware checklist",
      values: { "URL slug": "hardware-checklist", "Article content": "Inspect all equipment." }, status: "PUBLISHED" },
    { route: "/assets", noun: "asset", caption: "Name", name: "Setup laptop",
      values: { "Asset reference": "SET-001", "Asset type": "IT hardware", "Purchase cost (minor units)": "12345", "Currency code": "GBP" }, status: "MAINTENANCE" },
    { route: "/service-requests", noun: "request", caption: "Title", name: "Equipment setup",
      values: { Description: "Install the approved equipment." }, status: "TRIAGED" },
    { route: "/helpdesk", noun: "ticket", caption: "Subject", name: "Equipment fault",
      values: { Description: "Inspect the faulty equipment." }, status: "PENDING" },
  ];
  for (const entry of cases) {
    await page.goto(entry.route);
    await page.getByRole("button", { name: `Create your first ${entry.noun}` }).click();
    await page.getByLabel(entry.caption, { exact: true }).fill(entry.name);
    for (const [caption, value] of Object.entries(entry.values)) {
      if (value) await page.getByLabel(caption, { exact: true }).fill(value);
    }
    if (entry.noun === "request") await page.getByRole("combobox", { name: "Client", exact: true }).selectOption({ label: "Operations client" });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Record created.")).toBeVisible();
    await page.getByRole("button", { name: `Edit ${entry.name}` }).click();
    if (entry.noun === "article") await page.getByLabel("Article content").fill("Updated equipment checklist.");
    await page.getByRole("combobox", { name: "Status", exact: true }).first().selectOption(entry.status);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("listitem").filter({ hasText: entry.name })).toContainText(entry.status.toLowerCase());
    await page.getByRole("button", { name: `View ${entry.name}` }).click();
    await expect(page.getByRole("button", { name: "Close details" })).toBeVisible();
    if (entry.noun === "article") {
      await expect(page.getByText(/Version 2 · Hardware checklist/)).toBeVisible();
      await expect(page.getByText(/Version 1 · Hardware checklist/)).toBeVisible();
    }
    if (entry.noun === "asset") await expect(page.getByText("12345", { exact: true })).toBeVisible();
    if (entry.noun === "request" || entry.noun === "ticket") {
      await page.getByLabel("Comment", { exact: true }).fill("Coordinate installation with staff.");
      await page.getByRole("button", { name: "Add comment" }).click();
      await expect(page.getByText("Coordinate installation with staff.", { exact: true })).toBeVisible();
      await page.reload();
      await page.getByRole("button", { name: `View ${entry.name}` }).click();
      await expect(page.getByText("Coordinate installation with staff.", { exact: true })).toBeVisible();
      await expect(page.getByText(/Internal note ·/)).toBeVisible();
    }
    await page.screenshot({ path: testInfo.outputPath(entry.noun + ".png"), fullPage: true });
  }
  await page.goto("/workflows");
  await expect(page.getByText("No workflows yet.")).toBeVisible();
  await page.getByRole("button", { name: "New workflow" }).click();
  await page.getByLabel("Workflow name").fill("Prepare operations follow-up");
  await page.getByLabel("Trigger event").fill("manual");
  await page.getByLabel("Task title").fill("Review setup");
  await page.getByRole("button", { name: "Save workflow" }).click();
  await page.getByRole("button", { name: "Edit Prepare operations follow-up" }).click();
  await page.getByLabel("Workflow name").fill("Review operations follow-up");
  await page.getByRole("button", { name: "Save workflow" }).click();
  await expect(page.getByText("Review operations follow-up", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Review operations follow-up", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("workflows.png"), fullPage: true });
  await page.goto("/service-catalogue");
  await expect(page.getByText("No services in your catalogue yet")).toBeVisible();
  await page.getByRole("button", { name: "New service" }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Operations review");
  await page.getByLabel("Unit price (GBP)").fill("100");
  await page.getByRole("button", { name: "Add service", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Operations review" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row").filter({ hasText: "Operations review" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("service-catalogue.png"), fullPage: true });
  await page.goto("/resource-planning");
  await expect(page.getByText("Billable hours", { exact: true })).toBeVisible();
  await expect(page.getByText("0.0", { exact: true })).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath("resource-planning.png"), fullPage: true });
});
