import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string; brandId: string; nameEn: string; nameAr: string | null; officialUrl: string | null;
  sources: string[]; bottleSizesMl: number[]; prices: Json[]; mainAccords: string[];
  seasons: string[]; occasions: string[]; similar: Json[]; alternatives: Json[];
  notes: { top: string[]; middle: string[]; base: string[] };
  image: { localPath: string | null; sourceUrl: string | null };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[] = [], b: T[] = []): T[] => [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== "Unknown" && (!Array.isArray(value) || value.length > 0);
const plans = [
  { keeper: "junaid-perfumes-rafa-for-him-and-her-western-perfume-100-ml", removed: "junaid-perfumes-rafa-for-him-and-her-50-ml", sizes: [50, 100], name: "Rafa" },
  { keeper: "junaid-perfumes-ateeq-for-him-oriental-perfume-100-ml", removed: "junaid-perfumes-ateeq-for-him-french-and-oriental-perfume-50ml", sizes: [50, 100], name: "Ateeq" },
  { keeper: "junaid-perfumes-sapphire-for-him-and-her-100-ml", removed: "junaid-perfumes-sapphire-unisex-50ml", sizes: [50, 100], name: "Sapphire" },
];

async function main() {
  const fragrancePath = "data/fragrances/fragrances.json";
  const ratingPath = "data/ratings/snapshots.json";
  const relationshipPath = "data/relationships/alternatives.json";
  const brandPath = "data/brands/brands.json";
  const redirectPath = "data/fragrances/id-redirects.json";
  const reportPath = "reports/merged-fragrances.json";
  const fragrances = JSON.parse(await readFile(fragrancePath, "utf8")) as Fragrance[];
  const snapshots = JSON.parse(await readFile(ratingPath, "utf8")) as Snapshot[];
  const relationships = JSON.parse(await readFile(relationshipPath, "utf8")) as Json[];
  const brands = JSON.parse(await readFile(brandPath, "utf8")) as Json[];
  const redirects = JSON.parse(await readFile(redirectPath, "utf8")) as Record<string, string>;
  const previousReport = JSON.parse(await readFile(reportPath, "utf8")) as { merges?: Json[]; rejectedRatings?: Json[]; exclusions?: Json[] };
  const removedIds = new Set<string>();
  const merges: Json[] = [];

  for (const plan of plans) {
    const keeper = fragrances.find((f) => f.id === plan.keeper);
    const duplicate = fragrances.find((f) => f.id === plan.removed);
    if (!keeper || !duplicate) throw new Error(`Missing pair ${plan.keeper} / ${plan.removed}`);
    keeper.sources = union(keeper.sources, [duplicate.officialUrl, ...duplicate.sources].filter((x): x is string => Boolean(x)));
    keeper.bottleSizesMl = plan.sizes;
    keeper.prices = union(keeper.prices, duplicate.prices);
    keeper.mainAccords = union(keeper.mainAccords, duplicate.mainAccords);
    keeper.seasons = union(keeper.seasons, duplicate.seasons);
    keeper.occasions = union(keeper.occasions, duplicate.occasions);
    keeper.similar = union(keeper.similar, duplicate.similar);
    keeper.alternatives = union(keeper.alternatives, duplicate.alternatives);
    keeper.notes = { top: union(keeper.notes.top, duplicate.notes.top), middle: union(keeper.notes.middle, duplicate.notes.middle), base: union(keeper.notes.base, duplicate.notes.base) };
    keeper.nameAliases = union(Array.isArray(keeper.nameAliases) ? keeper.nameAliases as string[] : [], [duplicate.nameEn]);
    keeper.productVariants = plan.sizes.map((sizeMl, index) => ({ sizeMl, sourceUrl: index === 0 ? duplicate.officialUrl : keeper.officialUrl }));
    for (const field of ["releaseYear", "concentration", "descriptionEn", "descriptionAr", "family", "gender", "nameAr"] as const) {
      if (!hasValue(keeper[field]) && hasValue(duplicate[field])) (keeper as Json)[field] = duplicate[field];
    }
    keeper.identityResolution = { status: "verified-merged-size-variants", evidence: [keeper.officialUrl, duplicate.officialUrl], verifiedAt, reason: "Official descriptions and scent profiles identify the same fragrance in two bottle sizes" };
    removedIds.add(duplicate.id); redirects[duplicate.id] = keeper.id;
    merges.push({ canonicalId: keeper.id, mergedIds: [duplicate.id], canonicalName: plan.name, sizesMl: plan.sizes, evidence: [keeper.officialUrl, duplicate.officialUrl], verifiedAt, reason: "Same official fragrance offered in multiple bottle sizes" });
  }

  const sakuraPerfume = fragrances.find((f) => f.id === "junaid-perfumes-sakura-for-her-100-ml");
  const sakuraGel = fragrances.find((f) => f.id === "junaid-perfumes-sakura");
  const futainaSpray = fragrances.find((f) => f.id === "junaid-perfumes-futaina-for-her-french-perfume-100-ml");
  const futainaOil = fragrances.find((f) => f.id === "junaid-perfumes-futaina-for-her-25-ml");
  const oudCambodi = fragrances.find((f) => f.id === "junaid-perfumes-oud-siyoufi-for-him-and-her-arabic-oil-3-ml-copy");
  if (!sakuraPerfume || !sakuraGel || !futainaSpray || !futainaOil || !oudCambodi) throw new Error("Missing final identity correction record");
  sakuraGel.nameAliases = union(Array.isArray(sakuraGel.nameAliases) ? sakuraGel.nameAliases as string[] : [], [sakuraGel.nameEn]);
  Object.assign(sakuraGel, { nameEn: "Sakura Gel", officialNameEn: "Sakura Gel", nameAr: "جل ساكورا المعطر", officialNameAr: "جل ساكورا المعطر", productCategory: "personal-care", concentration: "Perfumed Gel", bottleSizesMl: [], productWeightGrams: 40 });
  for (const fragrance of [sakuraPerfume, sakuraGel]) fragrance.identityResolution = { status: "verified-distinct-variant", evidence: fragrance.officialUrl, verifiedAt, reason: "Official pages distinguish a 100 ml floral perfume from a 40 g perfumed gel" };
  futainaSpray.concentration = futainaSpray.concentration || "Perfume Spray";
  futainaOil.concentration = "Perfume Oil";
  for (const fragrance of [futainaSpray, futainaOil]) fragrance.identityResolution = { status: "verified-distinct-variant", evidence: fragrance.officialUrl, verifiedAt, reason: "Official pages distinguish the 100 ml spray from the 25 ml perfume oil" };
  oudCambodi.nameAliases = union(Array.isArray(oudCambodi.nameAliases) ? oudCambodi.nameAliases as string[] : [], [oudCambodi.nameEn]);
  Object.assign(oudCambodi, { nameEn: "Oud Cambodi", officialNameEn: "Oud Cambodi", nameAr: "عود كمبودي", officialNameAr: "عود كمبودي", gender: "Unisex", concentration: "Perfume Oil", bottleSizesMl: [3], identityResolution: { status: "verified-corrected-identity", evidence: oudCambodi.officialUrl, verifiedAt, reason: "Official product content identifies Oud Cambodi despite stale copied URL slug" } });

  const keptSnapshots: Snapshot[] = [];
  for (const snapshot of snapshots) {
    const canonicalId = redirects[snapshot.fragranceId];
    if (!canonicalId) { keptSnapshots.push(snapshot); continue; }
    const collision = keptSnapshots.find((s) => s.fragranceId === canonicalId && s.sourcePlatform === snapshot.sourcePlatform && s.sourceUrl === snapshot.sourceUrl);
    if (!collision) keptSnapshots.push({ ...snapshot, fragranceId: canonicalId });
  }
  for (const relationship of relationships) {
    const id = String(relationship.arabianFragranceId ?? ""); if (redirects[id]) relationship.arabianFragranceId = redirects[id];
  }
  const keptFragrances = fragrances.filter((f) => !removedIds.has(f.id));
  const counts = new Map<string, number>();
  for (const fragrance of keptFragrances) counts.set(fragrance.brandId, (counts.get(fragrance.brandId) ?? 0) + 1);
  for (const brand of brands) brand.totalFragrances = counts.get(String(brand.id)) ?? 0;
  await Promise.all([
    writeFile(fragrancePath, JSON.stringify(keptFragrances, null, 2), "utf8"),
    writeFile(ratingPath, JSON.stringify(keptSnapshots, null, 2), "utf8"),
    writeFile(relationshipPath, JSON.stringify([...new Map(relationships.map((r) => [key(r), r])).values()], null, 2), "utf8"),
    writeFile(brandPath, JSON.stringify(brands, null, 2), "utf8"),
    writeFile(redirectPath, JSON.stringify(redirects, null, 2) + "\n", "utf8"),
    writeFile(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), merges: [...(previousReport.merges ?? []), ...merges], redirects, rejectedRatings: previousReport.rejectedRatings ?? [], exclusions: previousReport.exclusions ?? [] }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ mergedSizeVariantGroups: plans.length, correctedIdentities: 2, verifiedDistinctProductForms: 2, endingRecords: keptFragrances.length });
}

main();
