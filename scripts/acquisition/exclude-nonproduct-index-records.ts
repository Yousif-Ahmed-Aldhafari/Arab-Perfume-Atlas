import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & { id: string; brandId: string; nameEn: string; nameAr: string | null; officialUrl: string | null };
type Snapshot = Json & { fragranceId: string };

const verifiedAt = "2026-11-30";
const excludedIds = new Set([
  "lattafa-shop", "lattafa-test", "lattafa-newtest", "lattafa-perfumes",
  "lattafa-lattafa", "lattafa-pride-lattafa-pride", "niche-emarati-niche-emarati",
  "nusuk-shop", "sapil-test",
]);

async function main() {
  const fragrancePath = "data/fragrances/fragrances.json";
  const ratingPath = "data/ratings/snapshots.json";
  const relationshipPath = "data/relationships/alternatives.json";
  const brandPath = "data/brands/brands.json";
  const reportPath = "reports/merged-fragrances.json";
  const fragrances = JSON.parse(await readFile(fragrancePath, "utf8")) as Fragrance[];
  const snapshots = JSON.parse(await readFile(ratingPath, "utf8")) as Snapshot[];
  const relationships = JSON.parse(await readFile(relationshipPath, "utf8")) as Json[];
  const brands = JSON.parse(await readFile(brandPath, "utf8")) as Json[];
  const previousReport = JSON.parse(await readFile(reportPath, "utf8")) as { merges?: Json[]; redirects?: Json; rejectedRatings?: Json[]; exclusions?: Json[] };
  const found = fragrances.filter((f) => excludedIds.has(f.id));
  if (found.length !== 0 && found.length !== excludedIds.size) throw new Error(`Expected ${excludedIds.size} initial index records or an idempotent rerun, found ${found.length}`);

  const yas = fragrances.find((f) => f.id === "yas-perfumes-mukh-collection");
  const junaid = fragrances.find((f) => f.id === "junaid-perfumes-collection-for-him-and-her-western-arabic-perfume-30-ml");
  if (!yas || !junaid) throw new Error("Missing real collection product correction record");
  yas.nameAliases = [...new Set([...(Array.isArray(yas.nameAliases) ? yas.nameAliases as string[] : []), yas.nameEn])];
  Object.assign(yas, { nameEn: "MUKH Collection", officialNameEn: "MUKH Collection", identityResolution: { status: "verified-corrected-identity", evidence: yas.officialUrl, verifiedAt, reason: "Official description names the product MUKH-collection; generic heading COLLECTION is not a sufficient canonical identity" } });
  junaid.nameAliases = [...new Set([...(Array.isArray(junaid.nameAliases) ? junaid.nameAliases as string[] : []), junaid.nameEn])];
  Object.assign(junaid, { nameEn: "Junaid Perfume Collection", officialNameEn: "Junaid Perfume Collection", nameAr: "مجموعة عطور جنيد", officialNameAr: "مجموعة عطور جنيد", productCategory: "gift-set", identityResolution: { status: "verified-corrected-identity", evidence: junaid.officialUrl, verifiedAt, reason: "Official description identifies a four-fragrance Junaid collection rather than an unnamed perfume" } });

  const keptFragrances = fragrances.filter((f) => !excludedIds.has(f.id));
  const keptSnapshots = snapshots.filter((s) => !excludedIds.has(s.fragranceId));
  const keptRelationships = relationships.filter((r) => !excludedIds.has(String(r.arabianFragranceId ?? "")));
  const counts = new Map<string, number>();
  for (const fragrance of keptFragrances) counts.set(fragrance.brandId, (counts.get(fragrance.brandId) ?? 0) + 1);
  for (const brand of brands) brand.totalFragrances = counts.get(String(brand.id)) ?? 0;
  const exclusions = [...new Map([...(previousReport.exclusions ?? []), ...found.map((f) => ({
    id: f.id, brandId: f.brandId, title: f.nameEn, evidence: f.officialUrl, verifiedAt,
    reason: "Store, taxonomy, or test index URL acquired as a product; no real-world fragrance identity",
  }))].map((item) => [String(item.id ?? JSON.stringify(item)), item])).values()];
  const displacedRating = {
    fragranceId: "lattafa-lattafa",
    sourcePlatform: "Parfumo",
    sourceFragranceId: "396172",
    sourceUrl: "https://www.parfumo.com/Perfumes/Lattafa/fakhar-lattafa-men",
    canonicalId: "lattafa-fakhar-black",
    rejectedReason: "Taxonomy-page record carried a conflicting duplicate-source rating for Fakhar Lattafa Men; canonical snapshot already exists",
  };
  const rejectedRatings = [...new Map([...(previousReport.rejectedRatings ?? []), displacedRating]
    .map((item) => [`${item.fragranceId}|${item.sourceUrl}|${item.sourceFragranceId}`, item])).values()];
  await Promise.all([
    writeFile(fragrancePath, JSON.stringify(keptFragrances, null, 2), "utf8"),
    writeFile(ratingPath, JSON.stringify(keptSnapshots, null, 2), "utf8"),
    writeFile(relationshipPath, JSON.stringify(keptRelationships, null, 2), "utf8"),
    writeFile(brandPath, JSON.stringify(brands, null, 2), "utf8"),
    writeFile(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), merges: previousReport.merges ?? [], redirects: previousReport.redirects ?? {}, rejectedRatings, exclusions }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ excludedIndexRecords: excludedIds.size, correctedRealCollections: 2, endingRecords: keptFragrances.length });
}

main();
