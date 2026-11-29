import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("staff can see recorded UTM values from a published enquiry form", async ({ page, browser }) => {
  const email = `forms-${randomUUID()}@test.clientos.invalid`;
  const password = "Local-forms-test-pass1";
  const organisationName = `Forms ${randomUUID().slice(0, 8)}`;
  expect((await page.request.post("/api/v1/auth/register", {
    data: { email, password, name: "Forms reviewer", organisationName },
  })).status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: organisationName })).toBeVisible();
  await page.goto("/growth/forms");
  await page.getByLabel("Form title").fill("Get a quote");
  await page.getByLabel("Description").fill("Tell us what you need.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Publish form", exact: true }).click();

  const link = page.getByRole("link", { name: "Open public form" });
  await expect(link).toBeVisible();
  const url = new URL((await link.getAttribute("href"))!);
  url.searchParams.set("utm_source", "Newsletter");
  url.searchParams.set("utm_medium", "Email");
  url.searchParams.set("utm_campaign", "Launch");
  const visitor = await browser.newPage();
  try {
    await visitor.goto(url.href);
    await visitor.getByLabel("First name").fill("Sample");
    await visitor.getByLabel("Email").fill("sample@example.test");
    await visitor.getByLabel("Message").fill("Please send a quote.");
    await visitor.getByRole("button", { name: "Submit enquiry" }).click();
    await expect(visitor.getByRole("status")).toHaveText("Your enquiry was received.");
  } finally {
    await visitor.close();
  }
  await page.getByRole("link", { name: "View submissions" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Newsletter" })).toContainText("Launch");
  await expect(page.getByText("sample@example.test")).toHaveCount(0);
});
