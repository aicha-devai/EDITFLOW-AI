import { test, expect } from "@playwright/test";

test.describe("external integrations management panel", () => {
  test("shows the three providers and keeps unconfigured state explicit", async ({ page }) => {
    await page.goto("/");
    const panel = page.locator("#integrations-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".integration-card")).toHaveCount(3);
    await expect(panel.locator(".integration-card")).toContainText(["vidIQ", "Canva", "Metricool"]);
    await expect(panel.locator(".integration-state")).toHaveCount(3);
    await expect(panel.locator(".integration-state").first()).toContainText("Not connected");
    await expect(panel.locator(".integration-notice")).toContainText("does not yet have a verified provider connection");
    await expect(panel.locator("input, textarea")).toHaveCount(0);
  });

  test("switches provider details without claiming a connection", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-integration-select="canva"]').click();
    await expect(page.locator(".integration-detail h3")).toHaveText("Canva");
    await expect(page.locator(".integration-capabilities")).toContainText("Create or import designs");
    await expect(page.locator(".integration-status-pill")).toContainText("Not connected");

    await page.locator('[data-integration-select="metricool"]').click();
    await expect(page.locator(".integration-detail h3")).toHaveText("Metricool");
    await expect(page.locator(".integration-fallback")).toContainText("manual scheduling");
    await expect(page.locator(".integration-status-pill")).toContainText("Not connected");
  });

  test("explains the approval gate for publishing actions", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".integration-policy")).toContainText("explicit confirmation");
  });
});
