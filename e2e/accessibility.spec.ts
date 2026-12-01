import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  ["home", "./"],
  ["catalog", "./#/catalog"],
  ["brands", "./#/brands"],
  ["brand detail", "./#/brand/Lattafa"],
  ["fragrance detail", "./#/fragrance/lattafa-khamrah"],
  ["alternatives", "./#/alternatives"],
  ["rankings", "./#/rankings"],
  ["comparison", "./#/compare"],
  ["favorites", "./#/favorites"],
  ["not found", "./#/not-a-real-route"],
] as const;

for (const [name, route] of routes) {
  test(`${name} has no detectable WCAG A/AA violations`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(
      results.violations.map(({ id, impact, nodes }) => ({
        id,
        impact,
        targets: nodes.map((node) => node.target.join(" ")).slice(0, 5),
      })),
    ).toEqual([]);
  });
}

test("image viewer dialog has no detectable WCAG A/AA violations", async ({ page }) => {
  await page.goto("./#/fragrance/lattafa-khamrah");
  await page.getByRole("button", { name: /تكبير صورة/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include("[role=dialog]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("reference details dialog has no detectable WCAG A/AA violations", async ({ page }) => {
  await page.goto("./#/alternatives");
  await page.locator(".alternative-target-btn").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include("[role=dialog]")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
