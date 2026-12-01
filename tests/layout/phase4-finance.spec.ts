import { randomUUID } from "node:crypto";
import { PNG } from "pngjs";
import { expect, test, type Page } from "@playwright/test";

async function signInOwner(page: Page) {
  const key = randomUUID();
  const email = `finance-browser-${key}@test.clientos.invalid`;
  const password = `Test-${key}`;
  const signup = await page.request.post("/api/v1/auth/register", {
    data: { name: "Finance Tester", email, password, organisationName: `Finance ${key}` },
  });
  expect(signup.status()).toBe(201);
  const { organisationId } = await signup.json();

  const { csrfToken } = await (await page.request.get("/api/auth/csrf")).json();
  const login = await page.request.post("/api/auth/callback/credentials", {
    form: { csrfToken, email, password, json: "true" },
  });
  expect(login.ok()).toBe(true);
  expect((await page.request.post("/api/v1/org-switch", { data: { organisationId } })).ok()).toBe(true);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("button", { name: `Finance ${key}`, exact: true })).toBeVisible();
  return key;
}

test("invoice record management confirms deletion and protects issued invoices", async ({ page }) => {
  await signInOwner(page);
  const draft = async (amount: number, isTest = false) => {
    const response = await page.request.post("/api/v1/invoices", { data: {
      creationKey: randomUUID(), isTest,
      lines: [{ description: "Browser fixture", quantity: 1, unitPriceMinor: amount }],
    } });
    expect(response.status()).toBe(201);
    return (await response.json()).id as string;
  };
  const [first, second, testDraft, issued] = await Promise.all([draft(1100), draft(1200), draft(1300, true), draft(1400)]);
  const foreignRequest = await page.request.post("/api/v1/invoices/records", {
    headers: { origin: "https://foreign.example" }, data: { action: "delete", ids: [first] },
  });
  expect(foreignRequest.status()).toBe(403);
  expect((await page.request.post(`/api/v1/invoices/${issued}/finalise`)).ok()).toBe(true);
  await page.locator("nav").getByRole("link", { name: "Invoices", exact: true }).click();
  const action = (name: string) => page.getByRole("menuitem", { name, exact: true }).click();
  await page.getByRole("button", { name: "Actions for Invoice 1", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Delete", exact: true })).toHaveCount(0);
  await action("Archive");
  await expect(page.getByText("Invoice archived.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Archived invoices", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Invoice 1", exact: true }).click();
  await action("Restore");
  await expect(page.getByText("No archived invoices.")).toBeVisible();
  await page.getByRole("button", { name: "Active invoices", exact: true }).click();
  await page.getByRole("button", { name: "Actions for Test draft invoice", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Finalise", exact: true })).toHaveCount(0);
  await action("Delete");
  const dialog = page.getByRole("dialog", { name: "Delete draft invoices?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect((await page.request.get(`/api/v1/invoices/${testDraft}`)).status()).toBe(200);
  await page.getByRole("button", { name: "Actions for Test draft invoice", exact: true }).click();
  await action("Delete");
  await dialog.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(page.getByText("Test draft invoice", { exact: true })).toHaveCount(0);
  const drafts = page.getByRole("checkbox", { name: "Select Invoice DRAFT", exact: true });
  await drafts.nth(0).check();
  await drafts.nth(1).check();
  await page.getByRole("button", { name: "Delete selected (2)", exact: true }).click();
  await expect(dialog).toContainText("Permanently delete 2");
  await dialog.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(drafts).toHaveCount(0);
  await page.reload();
  for (const id of [first, second, testDraft]) expect((await page.request.get(`/api/v1/invoices/${id}`)).status()).toBe(404);
  await expect(page.getByText("Invoice 1", { exact: true })).toBeVisible();
});

test("a finance owner drafts, issues, and reconciles an invoice across desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const key = await signInOwner(page);
  await expect(page.getByText("Monthly recurring revenue", { exact: false })).toBeVisible();
  for (const theme of ["aurora", "professional-dark", "professional-light"]) {
    await page.evaluate((value) => localStorage.setItem("encifone-theme", value), theme);
    await page.reload();
    await expect(page.getByText("Monthly recurring revenue", { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1441);
  }
  await page.getByRole("link", { name: "Invoices", exact: true }).last().click();
  await page.getByText("New invoice", { exact: true }).click();
  await page.getByLabel("Description").fill("Finance workflow");
  await page.getByLabel("Unit price (minor units)").fill("5000");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Invoice DRAFT")).toBeVisible();
  await page.getByRole("button", { name: "Actions for Invoice DRAFT" }).click();
  await page.getByRole("menuitem", { name: "Finalise", exact: true }).click();
  await expect(page.getByText("Invoice 1", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Actions for Invoice 1", exact: true }).click();
  await page.getByRole("menuitem", { name: "Record payment", exact: true }).click();
  await page.locator("summary").filter({ hasText: "Record payment" }).click();
  await page.getByLabel("Amount (GBP minor units)").fill("5000");
  await page.getByLabel("External reference").fill(`browser-${key}`);
  await page.getByRole("button", { name: "Record payment", exact: true }).click();
  await expect(page.getByText("paid", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  await page.goto("/payments");
  await expect(page.getByText(`Reference browser-${key}`)).toBeVisible();
  await expect(page.getByText(/Invoice 1.*allocated/)).toBeVisible();
});

test("all finance sidebar destinations load and catalogue prices feed estimates", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInOwner(page);
  const service = await page.request.post("/api/v1/service-items", {
    data: { name: "Catalogue consultation", unitPriceMinor: 4200, currency: "GBP" },
  });
  expect(service.status()).toBe(201);
  const { id: serviceId } = await service.json();
  const subscription = await page.request.post("/api/v1/subscriptions", {
    data: { title: "Recurring support", amountMinor: 12000, currency: "GBP", billingInterval: "ANNUAL", startDate: new Date(Date.now() - 60_000).toISOString() },
  });
  expect(subscription.status()).toBe(201);
  await page.reload();
  await expect(page.getByText("Monthly recurring revenue", { exact: false }).locator("..")).toContainText("10.00");
  for (const label of ["Estimates", "Invoices", "Payments", "Expenses", "Subscriptions", "Retainers", "Profitability", "Forecasting"]) {
    await page.locator("nav").getByRole("link", { name: label, exact: true }).click();
    await expect(page.getByRole("heading", { name: label, exact: true }).last()).toBeVisible();
  }
  await page.locator("nav").getByRole("link", { name: "Estimates", exact: true }).click();
  await page.getByText("New estimate", { exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill("Estimate from catalogue");
  await page.getByLabel("Catalogue service (optional)").selectOption(serviceId);
  await expect(page.getByLabel("Unit price (minor units)")).toHaveValue("4200");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Estimate from catalogue", { exact: true })).toBeVisible();
});

test("a portal client accepts a shared estimate and downloads only its own issued invoice", async ({ page, browser }) => {
  const key = await signInOwner(page);
  const createClient = async (name: string) => {
    const response = await page.request.post("/api/v1/clients", { data: { name } });
    expect(response.status()).toBe(201);
    return (await response.json()).id as string;
  };
  const clientId = await createClient("Portal finance customer");
  const otherClientId = await createClient("Different customer");
  const invite = await page.request.post(`/api/v1/clients/${clientId}/portal-users`, {
    data: { email: `portal-${key}@test.clientos.invalid` },
  });
  expect(invite.status()).toBe(201);
  const inviteUrl = new URL((await invite.json()).inviteUrl);
  const lines = [{ description: "Consultation", unitPriceMinor: 2900 }];
  const quote = await page.request.post("/api/v1/estimates", { data: { title: "Shared consultation", clientId, lines } });
  expect(quote.status()).toBe(201);
  const { id: quoteId } = await quote.json();
  expect((await page.request.patch(`/api/v1/estimates/${quoteId}`, { data: { status: "SENT" } })).ok()).toBe(true);
  const privateInvoice = await page.request.post("/api/v1/invoices", {
    data: { creationKey: randomUUID(), clientId: otherClientId, lines },
  });
  expect(privateInvoice.status()).toBe(201);
  const { id: privateInvoiceId } = await privateInvoice.json();
  expect((await page.request.post(`/api/v1/invoices/${privateInvoiceId}/finalise`)).ok()).toBe(true);

  const portal = await browser.newContext({ baseURL: inviteUrl.origin, viewport: { width: 390, height: 844 } });
  try {
    const acceptInvite = await portal.request.post("/api/portal/auth/accept-invite", {
      data: { token: inviteUrl.searchParams.get("token"), password: `Portal-${key}` },
    });
    expect(acceptInvite.ok()).toBe(true);
    const clientPage = await portal.newPage();
    await clientPage.goto("/portal/dashboard");
    await clientPage.getByRole("link", { name: "Invoices and estimates" }).click();
    await expect(clientPage.getByText("No issued invoices.")).toBeVisible();
    await expect(clientPage.getByText("Shared consultation", { exact: false })).toBeVisible();
    await clientPage.getByRole("button", { name: "Accept estimate", exact: true }).click();
    await expect(clientPage.getByText("Shared consultation · accepted")).toBeVisible();

    const accepted = await page.request.get(`/api/v1/estimates/${quoteId}`);
    const { acceptedInvoiceId } = await accepted.json();
    expect(acceptedInvoiceId).toBeTruthy();
    await expect(clientPage.getByText("No issued invoices.")).toBeVisible();
    expect((await page.request.post(`/api/v1/invoices/${acceptedInvoiceId}/finalise`)).ok()).toBe(true);
    await clientPage.reload();
    await expect(clientPage.getByRole("link", { name: "Download PDF" })).toHaveCount(1);
    const pdf = await portal.request.get(`/api/portal/finance/invoices/${acceptedInvoiceId}/pdf`);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await portal.request.get(`/api/portal/finance/invoices/${privateInvoiceId}/pdf`)).status()).toBe(404);
  } finally {
    await portal.close();
  }
});

test("an administrator previews branded documents and can revoke a public invoice", async ({ page, browser }) => {
  await signInOwner(page);
  await page.goto("/finance-settings");
  await expect(page.getByRole("heading", { name: "Finance & Billing" })).toBeVisible();
  await page.locator('select[name="template"]').selectOption("corporate");
  await page.getByLabel("Legal business name").fill("Verified example business");
  await page.getByLabel("Invoice prefix").fill("BRAND-");
  const logo = new PNG({ width: 1, height: 1 });
  logo.data.set([21, 94, 117, 255]);
  await page.getByLabel("Company logo").setInputFiles({
    name: "test-logo.png", mimeType: "image/png",
    buffer: PNG.sync.write(logo),
  });
  await page.getByRole("button", { name: "Save document settings" }).click();
  await expect(page.getByText("Document settings saved.")).toBeVisible();
  const sample = await page.request.get("/api/v1/finance/document-sample");
  expect(sample.status()).toBe(200);
  const sampleBytes = await sample.body();
  expect(sampleBytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(sampleBytes.toString("latin1")).toContain("/Subtype /Image");
  const created = await page.request.post("/api/v1/invoices", { data: {
    creationKey: randomUUID(), lines: [{ description: "Branded consulting", unitPriceMinor: 2000 }],
  } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  expect((await page.request.post(`/api/v1/invoices/${id}/finalise`)).ok()).toBe(true);
  await page.goto(`/invoices/${id}`);
  await expect(page.getByTitle("Invoice PDF preview")).toBeVisible();
  await page.getByRole("button", { name: "Generate link" }).click();
  const url = await page.getByLabel("Share this secure link").inputValue();
  const anonymous = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const customer = await anonymous.newPage();
    await customer.goto(url);
    await expect(customer.getByText("Invoice BRAND-1", { exact: true })).toBeVisible();
    await expect(customer.getByText("Verified example business")).toBeVisible();
    await expect(customer.getByText("Branded consulting")).toBeVisible();
    expect(await customer.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    const pdf = await anonymous.request.get(`${url}/pdf`);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).toString("latin1")).toContain("/Subtype /Link");
    await page.getByRole("button", { name: "Revoke link" }).click();
    await expect(page.getByRole("button", { name: "Generate link", exact: true })).toBeVisible();
    expect((await anonymous.request.get(`${url}/pdf`)).status()).toBe(404);
  } finally {
    await anonymous.close();
  }
});
