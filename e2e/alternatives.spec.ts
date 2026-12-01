import { expect, test } from "@playwright/test";

test("alternatives index renders every canonical relationship with evidence state", async ({ page }) => {
  await page.goto("./#/alternatives");

  await expect(page.locator(".alternative-card")).toHaveCount(110);
  await expect(page.locator(".relationship-type")).toHaveCount(110);
  await expect(page.locator(".relationship-type").first()).toContainText(
    /إلهام مؤكد رسميًا|تشابه متداول مجتمعيًا|بصمة عطرية متشابهة/,
  );
  await expect(page.locator(".relationship-evidence").first()).toContainText(
    /علاقة موثقة|غير موثقة — قيد التحقق/,
  );
});

test("relationship classification remains visible on fragrance details", async ({ page }) => {
  await page.goto("./#/fragrance/lattafa-khamrah");

  const comparison = page.locator(".detail-comparison-card").first();
  await expect(comparison).toContainText("Kilian Angels’ Share");
  await expect(comparison.locator(".relationship-type")).toHaveText("تشابه متداول مجتمعيًا");
  await expect(comparison).toContainText("غير موثقة — قيد التحقق");
});

test("alternatives remain usable without horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#/alternatives");
  await expect(page.locator(".alternative-card").first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
    .toBe(0);

  const trigger = page.locator(".alternative-target-btn").first();
  await trigger.focus();
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toBeFocused();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "إغلاق" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});
