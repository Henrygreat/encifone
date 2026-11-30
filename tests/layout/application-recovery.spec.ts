import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { NAV_GROUPS } from "../../src/components/app-shell/nav-config";

test.use({ timezoneId: "Pacific/Auckland" });

test("an authenticated user can switch workspaces and load core modules without runtime errors", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${page.url()} ${error.message.split("\n")[0]}`));
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && /script tag|hydration|Prisma|server component/i.test(text)) {
      errors.push(`${page.url()} ${text.split("\n")[0]}`);
    }
  });
  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.removeItem("encifone-theme");
    localStorage.setItem("theme", "light");
  });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/professional-light/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("encifone-theme"))).toBe("professional-light");

  const id = randomUUID();
  const email = `recovery-${id}@test.clientos.invalid`;
  const password = "Local-recovery-test-pass1";
  const workspace = `Recovery ${id.slice(0, 8)}`;
  expect((await page.request.post("/api/v1/auth/register", { data: {
    name: "Recovery reviewer", email, password, organisationName: workspace,
  } })).status()).toBe(201);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: workspace })).toBeVisible();
  await expect(page.getByText("Monthly recurring revenue", { exact: false })).toBeVisible();

  const second = `${workspace} second`;
  const create = await page.request.post("/api/v1/organisations", { data: { name: second } });
  expect(create.ok()).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: workspace, exact: true }).click();
  await page.getByRole("menuitem", { name: second }).click();
  await expect(page.getByRole("heading", { name: second })).toBeVisible();

  await page.goto("/members");
  await expect(page.getByLabel("Organisation name")).toHaveValue(second);
  const profileUrl = "/api/v1/organisations/settings";
  expect((await page.request.patch(profileUrl, { data: { timezone: "Invalid/Timezone" } })).status()).toBe(400);
  const renamed = `${second} renamed`;
  await page.getByLabel("Organisation name").fill(renamed);
  await page.getByLabel("Timezone", { exact: true }).fill("Pacific/Auckland");
  await page.getByLabel("Company registration number").fill("012345678");
  await page.getByLabel("Business address").fill("10 Test Street\nAuckland");
  await page.getByRole("button", { name: "Save organisation profile" }).click();
  await expect(page.getByText("Organisation profile saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Organisation name")).toHaveValue(renamed);
  await expect(page.getByLabel("Timezone", { exact: true })).toHaveValue("Pacific/Auckland");
  await expect(page.getByLabel("Company registration number")).toHaveValue("012345678");
  await expect(page.getByLabel("Business address")).toHaveValue("10 Test Street\nAuckland");
  await page.getByRole("button", { name: renamed, exact: true }).click();
  await page.getByRole("menuitem", { name: workspace, exact: true }).click();
  await expect(page.getByLabel("Organisation name")).toHaveValue(workspace);
  expect(await (await page.request.get(profileUrl)).json()).toMatchObject({ name: workspace, timezone: "Europe/London" });

  await page.goto("/team");
  await page.getByLabel("Department name").fill("Operations");
  await page.getByRole("button", { name: "Create department" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /^Operations$/ })).toBeVisible();
  await page.getByLabel("Team name").fill("Delivery");
  await page.getByLabel("Department", { exact: true }).selectOption({ label: "Operations" });
  await page.getByRole("button", { name: "Create team" }).click();
  await page.getByLabel("Member for Delivery").selectOption({ label: "Recovery reviewer" });
  await page.getByRole("button", { name: "Assign member" }).click();
  await expect(page.getByLabel("Member for Delivery")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("section").filter({ has: page.getByRole("heading", { name: "Delivery" }) })
    .getByText("Recovery reviewer", { exact: true })).toBeVisible();
  await page.getByText("Edit staff profile", { exact: true }).click();
  await page.getByLabel("Classification").selectOption("CONTRACTOR");
  await page.getByLabel("Weekly capacity (hours)").fill("24");
  await page.getByLabel("Skills (comma separated)").fill("Delivery, Support");
  await page.getByRole("button", { name: "Save staff profile" }).click();
  await expect(page.getByText("24 hours/week · Delivery, Support")).toBeVisible();

  for (const [name, theme] of [
    ["Aurora", "aurora"], ["Professional Dark", "professional-dark"], ["Professional Light", "professional-light"],
  ]) {
    await page.getByRole("button", { name: "Change theme" }).click();
    await page.getByRole("menuitem", { name: new RegExp(name) }).click();
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
  }

  for (const [path, name] of [
    ["/contacts", "Contacts"], ["/deals", "Pipeline"], ["/projects", "Projects"], ["/tasks", "Tasks"],
    ["/invoices", "Invoices"], ["/inbox", "Universal Inbox"], ["/calendar", "Calendar"],
    ["/communications", "Communication Centre"], ["/communications/manage/website-chat", "Website Chat"],
  ]) {
    const response = await page.goto(path);
    expect(response?.ok(), path).toBe(true);
    await expect(page.getByRole("heading", { name: new RegExp(name, "i") }).first(), path).toBeVisible();
    if (path === "/calendar") await expect(page.getByText("Times shown in Pacific/Auckland.")).toBeVisible();
  }
  await page.getByRole("link", { name: "Growth Overview", exact: true }).click();
  await expect(page).toHaveURL(/\/growth$/);
  await expect(page.getByRole("heading", { name: /Growth$/, level: 1 })).toBeVisible();
  await expect(page.getByText("No lead sources recorded")).toBeVisible();
  expect((await page.request.post("/api/v1/leads", { data: { firstName: "Growth fixture", source: "Website", status: "QUALIFIED" } })).status()).toBe(201);
  await page.getByLabel("CRM lead source").fill("Website");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "Daily lead acquisition" })).toBeVisible();
  await expect(page.getByText("Daily counts in UTC")).toBeVisible();
  await expect(page.getByText("Website", { exact: true }).first()).toBeVisible();
  for (const [name, theme, width] of [
    ["Aurora", "aurora", 1440], ["Professional Dark", "professional-dark", 768], ["Professional Light", "professional-light", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "Change theme" }).click();
    await page.getByRole("menuitem", { name: new RegExp(name) }).click();
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("link", { name: "Audiences", exact: true }).click();
  await page.getByLabel("Audience name").fill("VIP contacts");
  await page.getByLabel("Rule 1", { exact: true }).selectOption("tag");
  await page.getByLabel("Value 1", { exact: true }).fill("VIP");
  await page.getByRole("button", { name: "Save audience" }).click();
  await expect(page.getByText("VIP contacts · 0 matching contacts")).toBeVisible();
  await page.getByRole("link", { name: "Edit audience" }).click();
  await page.getByRole("button", { name: "Add condition" }).click();
  await page.getByRole("combobox", { name: "Rule 2" }).selectOption("status");
  await page.getByRole("combobox", { name: "Value 2" }).selectOption("ACTIVE");
  await page.getByRole("button", { name: "Check matching contacts" }).click();
  await expect(page.getByRole("status").filter({ hasText: "0 matching contacts" })).toBeVisible();
  await page.getByRole("button", { name: "Remove rule 1" }).click();
  await page.getByLabel("Audience name").fill("Active contacts");
  await page.getByRole("button", { name: "Save audience" }).click();
  await expect(page.getByText("Active contacts · 0 matching contacts")).toBeVisible();
  for (const [name, theme, width] of [
    ["Aurora", "aurora", 1440], ["Professional Dark", "professional-dark", 768], ["Professional Light", "professional-light", 390],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "Change theme" }).click();
    await page.getByRole("menuitem", { name: new RegExp(name) }).click();
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  }
  const enabledRoutes = new Set(NAV_GROUPS.flatMap((group) =>
    group.items.flatMap(({ href }) => href ? [href] : []),
  ));
  for (const href of enabledRoutes) {
    await test.step(`Owner can open ${href}`, async () => {
      const response = await page.goto(href);
      expect(response?.ok()).toBe(true);
      expect(new URL(page.url()).pathname).toBe(new URL(href, page.url()).pathname);
      await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
      await expect(page.getByText("This page couldn't load", { exact: false })).toHaveCount(0);
    });
  }
  await page.goto("/account/security");
  const personalProfileUrl = "/api/v1/account/profile";
  const origin = new URL(page.url()).origin;
  expect((await page.request.patch(personalProfileUrl, { headers: { origin: "https://foreign.example" }, data: {} })).status()).toBe(403);
  expect((await page.request.patch(personalProfileUrl, {
    headers: { origin }, data: { name: "Changed", phone: "", jobTitle: "", language: "", timezone: "", email: "other@example.test" },
  })).status()).toBe(400);
  await page.getByLabel("Display name").fill("Updated Reviewer");
  await page.getByLabel("Phone", { exact: true }).fill("+44 20 1234 1234");
  await page.getByLabel("Job title").fill("Delivery manager");
  await page.getByLabel("Preferred language").fill("en-gb");
  await page.getByLabel("Preferred timezone").fill("Pacific/Auckland");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Display name")).toHaveValue("Updated Reviewer");
  await expect(page.getByLabel("Phone", { exact: true })).toHaveValue("+44 20 1234 1234");
  await expect(page.getByLabel("Job title")).toHaveValue("Delivery manager");
  await expect(page.getByLabel("Preferred language")).toHaveValue("en-GB");
  await expect(page.getByLabel("Preferred timezone")).toHaveValue("Pacific/Auckland");
  await expect(page.getByLabel("Sign-in email")).toHaveValue(email);
  expect(errors).toEqual([]);
});
