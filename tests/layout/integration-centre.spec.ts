import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("password sign-in preserves organisation access and separates platform settings", async ({ page, baseURL }) => {
  const email = `integrations-${randomUUID()}@test.clientos.invalid`;
  const password = "Local-integrations-test1";
  const organisationName = `Integrations ${randomUUID().slice(0, 8)}`;
  expect((await page.request.post("/api/v1/auth/register", {
    data: { email, password, name: "Local reviewer", organisationName },
  })).status()).toBe(201);
  expect((await page.request.post("/api/v1/account/sign-in-methods", {
    data: { action: "link", provider: "google", password }, headers: { origin: baseURL! },
  })).status()).toBe(401);
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: organisationName })).toBeVisible();
  expect((await page.goto("/platform/integrations"))?.status()).toBe(404);
  await page.goto("/account/security");
  await expect(page.getByRole("heading", { name: "Connected sign-in methods" })).toBeVisible();
  expect((await page.request.post("/api/v1/account/sign-in-methods", {
    data: { action: "link", provider: "google", password }, headers: { origin: "https://example.invalid" },
  })).status()).toBe(403);
  expect((await page.request.post("/api/v1/account/sign-in-methods", {
    data: { action: "link", provider: "google", password: "wrong password" }, headers: { origin: baseURL! },
  })).status()).toBe(403);
  await page.goto("/growth/social");
  await page.getByRole("link", { name: "Connected accounts" }).click();
  await expect(page.getByRole("heading", { name: "Connected social accounts" })).toBeVisible();
  await expect(page.getByText("No social accounts have been connected.")).toBeVisible();
  await page.goto("/communications?filter=social");
  await expect(page.getByRole("heading", { name: "Communication Centre" })).toBeVisible();
  await expect(page.getByText("Facebook Pages", { exact: true })).toBeVisible();
});
