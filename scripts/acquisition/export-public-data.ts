import { mkdir, readFile, writeFile } from "node:fs/promises";

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8"));
  const fragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Record<string, unknown>[];
  const redirects = JSON.parse(
    await readFile("data/fragrances/id-redirects.json", "utf8"),
  ) as Record<string, string>;
  const inScope = fragrances.filter(
    (f) => (f.productCategory ?? "fragrance") === "fragrance",
  );
  const inScopeCounts = new Map<string, number>();
  for (const f of inScope) {
    const brandId = String(f.brandId ?? "");
    inScopeCounts.set(brandId, (inScopeCounts.get(brandId) ?? 0) + 1);
  }

  // Compact representation for public/data/atlas-catalog.json (only non-core records; core 112 are bundled in src/data/fragrances.json)
  const expandedOnly = inScope
    .filter((f) => f.dataTier !== "core-validated")
    .map((f) => ({
      id: f.id,
      brand: f.brand,
      brandId: f.brandId,
      countryCode: f.countryCode,
      nameEn: f.nameEn,
      nameAr: f.nameAr,
      officialNameEn: f.officialNameEn ?? null,
      officialNameAr: f.officialNameAr ?? null,
      nameAliases: f.nameAliases ?? [],
      originalRetailerTitle: f.originalRetailerTitle ?? null,
      nameVerification: f.nameVerification ?? null,
      gender: f.gender,
      releaseYear: f.releaseYear,
      concentration: f.concentration,
      bottleSizesMl: f.bottleSizesMl,
      descriptionEn: f.descriptionEn,
      descriptionAr: f.descriptionAr,
      notes: f.notes,
      mainAccords: f.mainAccords,
      family: f.family,
      seasons: f.seasons,
      occasions: f.occasions,
      prices: f.prices,
      image: f.image,
      officialUrl: f.officialUrl,
      sources: f.sources,
      similar: f.similar,
      alternatives: f.alternatives,
      verificationStatus: f.verificationStatus,
    }));

  const compactBrands = (brands as Record<string, unknown>[]).map((b) => ({
    id: b.id,
    nameEn: b.nameEn,
    nameAr: b.nameAr,
    countryCode: b.countryCode,
    countryEn: b.countryEn,
    countryAr: b.countryAr,
    region: b.region,
    parentCompany: b.parentCompany ?? null,
    category: b.category,
    officialUrl: b.officialUrl ?? null,
    totalFragrances: inScopeCounts.get(String(b.id)) ?? 0,
    coverageStatus: b.coverageStatus,
  }));

  await mkdir("public/data", { recursive: true });
  await writeFile(
    "public/data/atlas-catalog.json",
    JSON.stringify(expandedOnly),
    "utf8",
  );
  await writeFile(
    "public/data/atlas-brands.json",
    JSON.stringify(compactBrands),
    "utf8",
  );
  await writeFile(
    "public/data/atlas-redirects.json",
    JSON.stringify(redirects),
    "utf8",
  );

  console.log(
    `Exported ${expandedOnly.length} expanded fragrances and ${compactBrands.length} brands to public/data/`,
  );
}

main();
