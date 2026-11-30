import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

type Brand = { id: string; logoLocalPath: string | null; totalFragrances: number };
type Price = { amount?: number | null; min?: number | null; max?: number | null };
type Fragrance = {
  id: string; brandId: string; gender: string; concentration: string | null;
  bottleSizesMl: number[]; descriptionEn: string | null; descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] }; notesMode?: string;
  mainAccords: string[]; prices: Price[];
  image: { localPath: string | null; sourceUrl: string | null; verified: boolean };
  officialUrl: string | null; sources: string[]; productCategory?: string;
  alternativeResearchStatus?: string; dataTier?: string;
};
type RatingSnapshot = { fragranceId: string };

const hasText = (value: string | null | undefined) => Boolean(value?.trim());
const hasNotes = (f: Fragrance) => f.notes.top.length + f.notes.middle.length + f.notes.base.length > 0;
const hasPrice = (f: Fragrance) => f.prices.some((p) =>
  [p.amount, p.min, p.max].some((value) => typeof value === "number" && value > 0));

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const value = key(item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([a], [b]) => a.localeCompare(b)));
}

async function load<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, "utf8")) as T;
}

async function main() {
  const [brands, fragrances, snapshots, references, alternatives] = await Promise.all([
    load<Brand[]>("data/brands/brands.json"),
    load<Fragrance[]>("data/fragrances/fragrances.json"),
    load<RatingSnapshot[]>("data/ratings/snapshots.json"),
    load<Array<{ id: string }>>("data/reference-fragrances/references.json"),
    load<Array<{ arabianFragranceId: string }>>("data/relationships/alternatives.json"),
  ]);
  const logoAssetFiles = await readdir("src/assets/brands");
  const fragranceIds = new Set(fragrances.map((f) => f.id));
  const referenceIds = new Set(references.map((r) => r.id));
  const inScope = fragrances.filter((f) => (f.productCategory ?? "fragrance") === "fragrance");
  const brandCounts = new Map<string, number>();
  for (const f of fragrances) brandCounts.set(f.brandId, (brandCounts.get(f.brandId) ?? 0) + 1);

  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    canonicalFiles: ["data/brands/brands.json", "data/fragrances/fragrances.json",
      "data/ratings/snapshots.json", "data/reference-fragrances/references.json",
      "data/relationships/alternatives.json"],
    scopeRule: 'Only productCategory="fragrance" records count as in-scope fragrances. Ancillary categories remain visible until individually reconciled.',
    metrics: {
      brands: brands.length,
      linkedBrandLogos: brands.filter((b) => hasText(b.logoLocalPath)).length,
      unlinkedLogoAssetFiles: logoAssetFiles.filter((file) =>
        !brands.some((b) => b.logoLocalPath?.endsWith(`/${file}`)),
      ).length,
      totalLogoAssetFiles: logoAssetFiles.length,
      canonicalRecords: fragrances.length,
      inScopeFragrances: inScope.length,
      outOfScopeOrAncillaryRecords: fragrances.length - inScope.length,
      categoryCounts: countBy(fragrances, (f) => f.productCategory ?? "unclassified"),
      dataTierCounts: countBy(fragrances, (f) => f.dataTier ?? "unclassified"),
      uniqueIds: fragranceIds.size,
      duplicateIds: fragrances.length - fragranceIds.size,
      notesPyramids: fragrances.filter((f) => f.notesMode === "pyramid" && hasNotes(f)).length,
      recordsWithAnyStructuredNotes: fragrances.filter(hasNotes).length,
      arabicAccords: fragrances.filter((f) => f.mainAccords.length > 0).length,
      arabicDescriptions: fragrances.filter((f) => hasText(f.descriptionAr)).length,
      englishDescriptions: fragrances.filter((f) => hasText(f.descriptionEn)).length,
      prices: fragrances.filter(hasPrice).length,
      verifiedGender: fragrances.filter((f) => ["Men", "Women", "Unisex"].includes(f.gender)).length,
      concentrations: fragrances.filter((f) => hasText(f.concentration)).length,
      bottleSizes: fragrances.filter((f) => f.bottleSizesMl.length > 0).length,
      officialUrls: fragrances.filter((f) => hasText(f.officialUrl)).length,
      sourceAttribution: fragrances.filter((f) => f.sources.length > 0).length,
      authenticImageCandidates: fragrances.filter((f) => f.image.verified && (hasText(f.image.localPath) || hasText(f.image.sourceUrl))).length,
      localImages: fragrances.filter((f) => hasText(f.image.localPath)).length,
      ratedArabianFragrances: new Set(snapshots.filter((s) => fragranceIds.has(s.fragranceId)).map((s) => s.fragranceId)).size,
      ratedInternationalReferences: new Set(snapshots.filter((s) =>
        s.fragranceId.startsWith("ref:") && referenceIds.has(s.fragranceId.slice(4)),
      ).map((s) => s.fragranceId)).size,
      ratingSnapshots: snapshots.length,
      canonicalAlternativeRelationships: alternatives.length,
      alternativeResearchStatus: countBy(fragrances, (f) => f.alternativeResearchStatus ?? "unclassified"),
      brandsWithZeroCanonicalRecords: brands.filter((b) => (brandCounts.get(b.id) ?? 0) === 0).length,
      brandCountMismatches: brands.filter((b) => b.totalFragrances !== (brandCounts.get(b.id) ?? 0)).length,
    },
  };
  await mkdir("reports", { recursive: true });
  await writeFile("reports/canonical-baseline.json", `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main();
