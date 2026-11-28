import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("social drafts move between planned dates and require approval for manual export", async ({ page }) => {
  const email = `social-${randomUUID()}@test.clientos.invalid`;
  const password = "Local-social-test-pass1";
  const organisationName = `Social ${randomUUID().slice(0, 8)}`;
  expect((await page.request.post("/api/v1/auth/register", {
    data: { email, password, name: "Social reviewer", organisationName },
  })).status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: organisationName })).toBeVisible();

  await page.goto("/growth/social?date=2027-02-01&view=week");
  await expect(page.getByText("No posts match this period and filter.")).toBeVisible();
  await page.getByRole("link", { name: "Compose post" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Launch post");
  await page.getByLabel("Post copy").fill("Try our new release.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Launch post").first()).toBeVisible();
  await page.goto("/growth/social?date=2027-02-01&view=week");
  await page.getByRole("link", { name: /Launch post/ }).dragTo(page.locator("section").filter({ has: page.getByRole("heading", { name: /Tue/ }) }));
  await expect(page).toHaveURL(/date=2027-02-02/);

  await page.goto("/growth/social?date=2027-02-02&view=day");
  await page.getByRole("link", { name: /Launch post/ }).click();
  await expect(page.getByRole("link", { name: "Download post copy" })).toHaveCount(0);
  await page.getByRole("button", { name: "Approve for export" }).click();
  await expect(page.getByRole("link", { name: "Download post copy" })).toBeVisible();
  const csv = await page.request.get("/api/v1/growth/social/export?date=2027-02-02");
  expect(csv.ok()).toBe(true);
  expect(await csv.text()).toContain("Launch post,Facebook Pages,2027-02-02,Approved for manual export");
});
