import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("staff sign-in is rate limited and recovery endpoints reject foreign origins", async ({ page, baseURL }) => {
  const email = `staff-limit-${randomUUID()}@test.clientos.invalid`;
  await page.goto("/accept-invite");
  await expect(page.getByText("This link is invalid.", { exact: false })).toBeVisible();
  const invite = await page.request.get("/accept-invite");
  expect(invite.headers()["referrer-policy"]).toBe("no-referrer");
  expect(invite.headers()["x-frame-options"]).toBe("DENY");
  expect((await page.request.post("/api/v1/auth/recovery", {
    headers: { origin: "https://example.invalid" }, data: { action: "request-reset", email },
  })).status()).toBe(403);
  const csrf = await (await page.request.get("/api/auth/csrf")).json();
  let status = 0;
  let retryAfter: string | undefined;
  for (let i = 0; i < 9; i++) {
    const body = { email, password: "wrong-password", csrfToken: csrf.csrfToken, callbackUrl: baseURL!, json: "true" };
    const response = await page.request.post("/api/auth/callback/credentials", i % 2 ? { data: body } : { form: body });
    status = response.status();
    retryAfter = response.headers()["retry-after"];
  }
  expect(status).toBe(429);
  expect(Number(retryAfter)).toBeGreaterThan(0);
});
