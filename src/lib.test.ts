import { describe, expect, it } from "vitest";
import { fragrances } from "./data/catalog";
import { brandLogo, imagePath, priceLabel, searchText, splitAccords } from "./lib";
describe("catalog helpers", () => {
  it("preserves the 112-entry legacy catalog", () =>
    expect(fragrances).toHaveLength(112));
  it("indexes Arabic and English metadata", () => {
    const f = fragrances[0];
    expect(searchText(f)).toContain(f.brand.toLowerCase());
    expect(searchText(f)).toContain("بخور");
  });
  it("keeps corrected retailer titles searchable as aliases", () => {
    const corrected = {
      ...fragrances[0],
      nameAliases: ["Original Retailer Listing 100ml"],
      originalRetailerTitle: "Legacy SEO Product Title",
    };
    expect(searchText(corrected)).toContain("original retailer listing 100ml");
    expect(searchText(corrected)).toContain("legacy seo product title");
  });
  it("labels ranges without inventing a point price", () => {
    expect(priceLabel(fragrances[1].prices[0])).toBe("25–50 USD");
    expect(priceLabel(undefined, "ar")).toBe("السعر غير موثق");
    expect(priceLabel(undefined, "en")).toBe("Price undocumented");
  });
  it("resolves brand logos and falls back safely for missing images", () => {
    expect(brandLogo("Lattafa")).toBeTruthy();
    expect(brandLogo("NonExistentBrand123")).toBeNull();
    const noImg = {
      ...fragrances[0],
      image: { localPath: null, sourceUrl: null, licenseStatus: "unavailable", verified: false },
    };
    expect(imagePath(noImg)).toContain("image-unavailable.svg");
  });
  it("splits combined Arabic accords into separate scent labels", () => {
    expect(splitAccords(["حمضيات ونعناع وأخشاب"])).toEqual([
      "حمضيات",
      "نعناع",
      "أخشاب",
    ]);
    expect(splitAccords(["ورد وفلفل وردي ومسك"])).toEqual([
      "ورد",
      "فلفل وردي",
      "مسك",
    ]);
  });
});
