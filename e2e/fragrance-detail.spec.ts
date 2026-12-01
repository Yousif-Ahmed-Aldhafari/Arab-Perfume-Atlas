import { expect, test } from "@playwright/test";

const detailUrl = "./#/fragrance/lattafa-khamrah";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.removeItem("apa-favorites-v1");
    localStorage.removeItem("apa-compare-v1");
  });
});
test("detail page keeps every required section visible and exposes interaction states", async ({ page }) => {
  await page.goto(detailUrl);

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1, name: "خمرة" })).toBeVisible();
  await expect(page.locator(".detail-brand")).toContainText("Lattafa");
  await expect(page.getByRole("button", { name: /تكبير صورة Khamrah/ })).toBeVisible();

  for (const heading of [
    "وصف العطر",
    "الروائح الرئيسية",
    "الهرم العطري",
    "الأداء",
    "الاستخدام",
    "التقييمات والشهرة",
    "المراجعات المجتمعية",
    "المقارنات العطرية",
    "المصادر",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }

  await expect(page.locator(".performance-grid")).toContainText("الثبات");
  await expect(page.locator(".performance-grid")).toContainText("الانتشار");
  await expect(page.getByText("لم تتوفر نصوص مراجعات مرخصة للعرض حتى الآن")).toBeVisible();
  await expect(page.locator(".source-list")).toContainText("مصدر داعم مسجل");
  await expect(page.getByText("لم تتوفر معلومات موثوقة حتى الآن").first()).toBeVisible();

  const favorite = page.getByRole("button", { name: "أضف للمفضلة" });
  await favorite.click();
  await expect(page.getByRole("button", { name: "محفوظ" })).toHaveAttribute("aria-pressed", "true");

  const compare = page.getByRole("button", { name: "أضف للمقارنة" });
  await compare.click();
  await expect(page.getByRole("button", { name: "مضاف للمقارنة" })).toHaveAttribute("aria-pressed", "true");

  const pageText = await page.locator("main").innerText();
  expect(pageText).not.toMatch(/\b(?:undefined|null|NaN)\b/);
});
test("image viewer traps keyboard focus, locks scroll, and restores the trigger", async ({ page }) => {
  await page.goto(detailUrl);
  const trigger = page.getByRole("button", { name: /تكبير صورة Khamrah/ });
  await trigger.focus();
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Khamrah" });
  await expect(dialog).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  await expect(dialog).toBeFocused();

  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "إغلاق" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator(".viewer-bar button")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("detail page has no horizontal overflow across required representative viewports", async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(detailUrl);
    await expect(page.locator(".detail")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBe(0);
  }
});
