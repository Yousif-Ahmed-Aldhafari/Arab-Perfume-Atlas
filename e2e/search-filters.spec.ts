import { expect, test } from "@playwright/test";

test("catalog typing replaces URL state instead of flooding browser history", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: /استكشف العطور/ }).click();
  const historyBeforeTyping = await page.evaluate(() => history.length);
  const search = page.getByRole("textbox", { name: /ابحث بالاسم/ });

  await search.pressSequentially("Khamrah", { delay: 20 });
  await expect(page).toHaveURL(/q=Khamrah/);
  await expect(page.locator(".card").first()).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(historyBeforeTyping);

  await page.goBack();
  await expect(page.locator(".hero h1")).toBeVisible();
});

test("catalog search ignores outer whitespace and remains case insensitive", async ({ page }) => {
  await page.goto("./#/catalog");
  const search = page.getByRole("textbox", { name: /ابحث بالاسم/ });

  await search.fill("  khamrah  ");
  await expect(page.locator(".card").first()).toBeVisible();
  await expect(page.locator(".card-name").first()).toContainText(/Khamrah/i);
});

test("accord filter is generated from catalog data instead of a fixed shortlist", async ({ page }) => {
  await page.goto("./#/catalog");
  await page.getByRole("button", { name: "الروائح الرئيسية" }).click();

  const menu = page.getByRole("listbox", { name: "الروائح الرئيسية" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("option")).toHaveCount(90);
  await menu.getByRole("button", { name: "برغموت", exact: true }).click();
  await expect(page).toHaveURL(/accord=/);
  await expect(page.locator(".card").first()).toBeVisible();
});

test("brand typing also preserves useful browser back behavior", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("banner").getByRole("link", { name: "البراندات", exact: true }).click();
  const historyBeforeTyping = await page.evaluate(() => history.length);
  const search = page.getByRole("textbox", { name: /ابحث بالاسم/ });

  await search.pressSequentially("Lattafa", { delay: 20 });
  await expect(page.locator(".brand-card")).toHaveCount(2);
  await expect(page.locator(".brand-card")).toContainText(["Lattafa", "Lattafa"]);
  expect(await page.evaluate(() => history.length)).toBe(historyBeforeTyping);

  await page.goBack();
  await expect(page.locator(".hero h1")).toBeVisible();
});

test("critical catalog controls retain touch-friendly targets on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#/catalog");

  for (const selector of [".heart", ".compare-toggle", ".filter-select-trigger", ".pagination-page"]) {
    const control = page.locator(selector).first();
    await expect(control).toBeVisible();
    await expect
      .poll(() => control.evaluate((element) => element.getBoundingClientRect().width))
      .toBeGreaterThanOrEqual(44);
    await expect
      .poll(() => control.evaluate((element) => element.getBoundingClientRect().height))
      .toBeGreaterThanOrEqual(44);
  }
});
