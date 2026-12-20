import path from "node:path";
import { test, expect } from "@playwright/test";

test("IG Story picker opens and generates a story preview", async ({ page }) => {
  await page.route("**/rest/v1/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.route("**/api/photos**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ photos: [] }),
    }),
  );

  await page.goto("/photos", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /IG Story/i }).click();
  await expect(page.getByText("Pilih template story")).toBeVisible();
  await expect(page.getByText("Cream Editorial", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Dusty Blue Arch", { exact: true }).first()).toBeVisible();

  const storyInput = page.locator('input[type="file"]').nth(1);
  await storyInput.setInputFiles(path.resolve("src/assets/logo-mark.png"));

  await expect(page.getByText("Sedia untuk story")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("img", { name: "Preview IG Story" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Kongsi ke IG Story/i })).toBeVisible();
});
