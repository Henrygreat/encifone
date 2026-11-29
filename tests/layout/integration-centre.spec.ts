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
  await page.getByRole("searchbox", { name: "Search integrations" }).fill("Facebook");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Facebook Pages", { exact: true })).toBeVisible();
  await expect(page.getByText("Instagram", { exact: true })).toHaveCount(0);
});

test("configured GitHub sign-in requests identity scope with state and PKCE", async ({ page, baseURL }) => {
  const response = await page.request.get("/api/auth/providers");
  const providers = await response.json();
  test.skip(!providers.github, "GitHub test credentials were not configured");
  await page.route("https://github.com/login/oauth/authorize?*", (route) => route.fulfill({ status: 200, body: "Mock consent screen" }));
  await page.goto("/login");
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByText("Mock consent screen")).toBeVisible();
  const url = new URL(page.url());
  expect(url.searchParams.get("scope")).toBe("read:user");
  expect(url.searchParams.get("redirect_uri")).toBe(new URL("/api/auth/callback/github", baseURL).href);
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("code_challenge")).toBeTruthy();
  expect(url.searchParams.get("state")).toBeTruthy();
});
