import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

type Theme = "aurora" | "professional-dark" | "professional-light";

test.describe("Dashboard layout regression", () => {
  const desktopViewport = { width: 1440, height: 900 };
  const themes: Theme[] = ["aurora", "professional-dark", "professional-light"];

  for (const theme of themes) {
    test(`no horizontal overflow and equalized key row heights in ${theme}`, async ({ page }) => {
      await page.setViewportSize(desktopViewport);
      await page.addInitScript((value) => localStorage.setItem("encifone-theme", value), theme);
      await page.goto("/login");
      expect(["localhost", "127.0.0.1", "[::1]"]).toContain(new URL(page.url()).hostname);
      const id = randomUUID();
      const email = `dashboard-${id}@test.clientos.invalid`;
      const password = "Local-dashboard-test-pass1";
      const workspace = `Dashboard ${id.slice(0, 8)}`;
      const registration = await page.request.post("/api/v1/auth/register", { data: {
        name: "Dashboard reviewer", email, password, organisationName: workspace,
      } });
      expect(registration.status()).toBe(201);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole("heading", { name: workspace })).toBeVisible();
      await expect(page.locator("html")).toHaveClass(new RegExp(theme));
      await page.evaluate(() => document.fonts.ready);

      const overflow = await page.evaluate(() => {
        const root = document.documentElement;
        return {
          clientWidth: root.clientWidth,
          scrollWidth: root.scrollWidth,
          hasHorizontalOverflow: root.scrollWidth > root.clientWidth + 1,
        };
      });
      expect(overflow.hasHorizontalOverflow).toBeFalsy();

      const heights = await page.evaluate(() => {
        const byId = (id: string) => document.querySelector(`[data-testid=\"${id}\"]`)?.getBoundingClientRect().height ?? null;
        return {
          operational: byId("operational-kpis-card"),
          salesPerformance: byId("sales-performance-card"),
          leadSource: byId("lead-source-card"),
          attention: byId("attention-card"),
          recentActivity: byId("recent-activity-card"),
          quickActions: byId("quick-actions-card"),
        };
      });

      expect(heights.operational).not.toBeNull();
      expect(heights.salesPerformance).not.toBeNull();
      expect(heights.leadSource).not.toBeNull();
      expect(heights.attention).not.toBeNull();
      expect(heights.recentActivity).not.toBeNull();
      expect(heights.quickActions).not.toBeNull();

      const epsilon = 2;
      expect(Math.abs((heights.operational ?? 0) - (heights.salesPerformance ?? 0))).toBeLessThanOrEqual(epsilon);
      expect(Math.abs((heights.leadSource ?? 0) - (heights.attention ?? 0))).toBeLessThanOrEqual(epsilon);
      expect(Math.abs((heights.recentActivity ?? 0) - (heights.quickActions ?? 0))).toBeLessThanOrEqual(epsilon);
    });
  }
});
