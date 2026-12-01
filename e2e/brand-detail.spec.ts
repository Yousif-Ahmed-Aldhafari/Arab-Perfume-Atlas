import { expect, test } from "@playwright/test";

const brandUrl = "./#/brand/Lattafa";

test("brand route renders a real brand profile and filtered catalog", async ({ page }) => {
  await page.goto(brandUrl);

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator(".brand-profile")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "لطافة" })).toBeVisible();
  await expect(page.locator(".brand-profile-en")).toHaveText("Lattafa");
  await expect(page.locator(".brand-facts")).toContainText("عدد العطور");
  await expect(page.getByRole("heading", { level: 2, name: "المجموعات" })).toBeVisible();
  await expect(page.getByText("لم تتوفر معلومات موثوقة حتى الآن").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "كتالوج العطور" })).toBeVisible();

  const fullCatalog = page.getByRole("link", { name: "عرض الكتالوج الكامل" });
  await expect(fullCatalog).toHaveAttribute("href", /catalog\?brand=Lattafa/);
  await fullCatalog.click();
  await expect(page).toHaveURL(/#\/catalog\?brand=Lattafa/);
  await expect(page.locator(".card").first()).toBeVisible();
  await expect(page.locator(".card .overline")).toHaveText(
    Array(await page.locator(".card .overline").count()).fill("Lattafa"),
  );
});

test("unknown brand route has an honest not-found state", async ({ page }) => {
  await page.goto("./#/brand/not-a-real-brand");
  await expect(page.getByText("404")).toBeVisible();
  await expect(page.getByRole("button", { name: "العودة للرئيسية" })).toBeVisible();
});

test("brand detail has no horizontal overflow at representative widths", async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto(brandUrl);
    await expect(page.locator(".brand-profile")).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBe(0);
  }
});
