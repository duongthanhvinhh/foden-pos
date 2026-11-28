import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("public site", () => {
  test("home renders every section in English", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Personal Operating System/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    for (const id of ["about", "interests", "focus", "journey", "latest-posts", "contact"]) {
      await expect(page.locator(`section#${id}`)).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Areas of interest" })).toBeVisible();
    await expect(page.getByText("AI & Human Productivity")).toBeVisible();
  });

  test("home renders in Vietnamese at /vi", async ({ page }) => {
    await page.goto("/vi");
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await expect(page.getByRole("heading", { name: "Lĩnh vực quan tâm" })).toBeVisible();
    await expect(page.getByText("AI & Năng suất con người")).toBeVisible();
  });

  test("locale switcher toggles language", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Language: VI/i }).click();
    await expect(page).toHaveURL(/\/vi$/);
  });

  test("blog index renders", async ({ page }) => {
    await page.goto("/blog");
    await expect(page.getByRole("heading", { level: 1, name: "Blog" })).toBeVisible();
  });

  test("home has no serious accessibility violations", async ({ page }) => {
    // Audit the settled page: mid-animation opacity would register as false contrast failures.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)).toEqual([]);
  });

  test("robots and sitemap are served", async ({ request }) => {
    expect((await request.get("/robots.txt")).ok()).toBeTruthy();
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /dashboard");
    expect((await request.get("/sitemap.xml")).ok()).toBeTruthy();
  });
});

test.describe("auth guard", () => {
  test("dashboard redirects anonymous users to login", async ({ page }) => {
    await page.goto("/dashboard/goals");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fgoals/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("localized dashboard redirects to localized login", async ({ page }) => {
    await page.goto("/vi/dashboard");
    await expect(page).toHaveURL(/\/vi\/login/);
  });

  test("AI API rejects anonymous calls", async ({ request }) => {
    const res = await request.post("/api/ai/chat", { data: { message: "hi" } });
    expect(res.status()).toBe(401);
  });

  test("health endpoint responds", async ({ request }) => {
    const res = await request.get("/api/health");
    expect([200, 503]).toContain(res.status());
  });
});
