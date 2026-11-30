import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string; brandId: string; nameEn: string; nameAr: string | null;
  sources: string[]; officialUrl: string | null; bottleSizesMl: number[];
  prices: Json[]; notes: { top: string[]; middle: string[]; base: string[] };
  mainAccords: string[]; seasons: string[]; occasions: string[];
  similar: Json[]; alternatives: Json[];
  image: { localPath: string | null; sourceUrl: string | null; licenseStatus: string; verified: boolean };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const groups: Array<{ keeper: string; removed: string[]; evidence: string }> = [
  { keeper: "lattafa-badee-al-oud-oud-for-glory", removed: ["lattafa-badee-al-oud-oud-for-glory-2"], evidence: "https://lattafa.com/product/badee-al-oud-oud-for-glory/" },
  { keeper: "lattafa-anniversary-edition-yara-and-yara-candy", removed: ["lattafa-anniversary-edition-yara-and-yara-candy-2"], evidence: "https://lattafa.com/product/anniversary-edition-yara-and-yara-candy/" },
  { keeper: "lattafa-harlequin-cream-give-me-gourmand", removed: ["lattafa-harlequin-cream-give-me-gourmand-2"], evidence: "https://lattafa.com/product/harlequin-cream-give-me-gourmand/" },
  { keeper: "lattafa-matcha-swirl-give-me-gourmand", removed: ["lattafa-matcha-swirl-give-me-gourmand-2"], evidence: "https://lattafa.com/product/matcha-swirl-give-me-gourmand/" },
  { keeper: "lattafa-choco-overdose-give-me-gourmand", removed: ["lattafa-choco-overdose-give-me-gourmand-2"], evidence: "https://lattafa.com/product/choco-overdose-give-me-gourmand/" },
  { keeper: "lattafa-mallow-madness-give-me-gourmand", removed: ["lattafa-mallow-madness-give-me-gourmand-2"], evidence: "https://lattafa.com/product/mallow-madness-give-me-gourmand/" },
  { keeper: "lattafa-cookie-crave-give-me-gourmand", removed: ["lattafa-cookie-crave-give-me-gourmand-2"], evidence: "https://lattafa.com/product/cookie-crave-give-me-gourmand/" },
  { keeper: "lattafa-whipped-pleasure-give-me-gourmand", removed: ["lattafa-whipped-pleasure-give-me-gourmand-2"], evidence: "https://lattafa.com/product/whipped-pleasure-give-me-gourmand/" },
  { keeper: "lattafa-vanilla-freak-give-me-gourmand", removed: ["lattafa-vanilla-freak-give-me-gourmand-2"], evidence: "https://lattafa.com/product/vanilla-freak-give-me-gourmand/" },
  { keeper: "lattafa-berry-on-top-give-me-gourmand", removed: ["lattafa-berry-on-top-give-me-gourmand-2"], evidence: "https://lattafa.com/product/berry-on-top-give-me-gourmand/" },
  { keeper: "lattafa-esraa-concentrated-oil", removed: ["lattafa-esraa-concentrated-oil-2"], evidence: "https://lattafa.com/product/esraa-concentrated-oil/" },
  { keeper: "lattafa-maitha-concentrated-oil", removed: ["lattafa-maitha-concentrated-oil-2"], evidence: "https://lattafa.com/product/maitha-concentrated-oil/" },
  { keeper: "lattafa-abraaj-concentrated-oil", removed: ["lattafa-abraaj-concentrated-oil-2"], evidence: "https://lattafa.com/product/abraaj-concentrated-oil/" },
  { keeper: "lattafa-haakim-concentrated-oil", removed: ["lattafa-haakim-concentrated-oil-2"], evidence: "https://lattafa.com/product/haakim-concentrated-oil/" },
  { keeper: "lattafa-amoura-concentrated-oil", removed: ["lattafa-amoura-concentrated-oil-2"], evidence: "https://lattafa.com/product/amoura-concentrated-oil/" },
  { keeper: "lattafa-peace-love", removed: ["lattafa-peace-love-2"], evidence: "https://lattafa.com/product/peace-love/" },
  { keeper: "lattafa-ameer-al-oudh-intense", removed: ["lattafa-ameer-al-oudh-intense-2"], evidence: "https://lattafa.com/product/ameer-al-oudh-intense/" },
  { keeper: "lattafa-opulent-collection-25ml", removed: ["lattafa-opulent-collection-25ml-2"], evidence: "https://lattafa.com/product/opulent-collection-25ml/" },
  { keeper: "lattafa-my-yara-collection-25-ml", removed: ["lattafa-my-yara-collection-25-ml-2"], evidence: "https://lattafa.com/product/my-yara-collection-25-ml/" },
  { keeper: "lattafa-anniversary-edition-asad-zanzibar-asad", removed: ["lattafa-anniversary-edition-asad-zanzibar-asad-2"], evidence: "https://lattafa.com/product/anniversary-edition-asad-zanzibar-asad/" },
  { keeper: "lattafa-musk-sugar-plum-thameen-collection", removed: ["lattafa-musk-sugar-plum-thameen-collection-2", "lattafa-d9-85-d8-b3-d9-83-d8-b3-d9-83-d8-b1-d8-a7-d9-84-d8-a8-d8-b1-d9-82-d9-88-d9-82-d9-2", "lattafa-d9-85-d8-b3-d9-83-d8-b3-d9-83-d8-b1-d8-a7-d9-84-d8-a8-d8-b1-d9-82-d9-88-d9-82-d9"], evidence: "https://lattafa.com/ar/product/%D9%85%D8%B3%D9%83-%D8%B3%D9%83%D8%B1-%D8%A7%D9%84%D8%A8%D8%B1%D9%82%D9%88%D9%82-%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9-%D8%AB%D9%85%D9%8A%D9%86/" },
  { keeper: "lattafa-musk-candy-rose-thameen-collection", removed: ["lattafa-d9-85-d8-b3-d9-83-d9-83-d8-a7-d9-86-d8-af-d9-8a-d8-b1-d9-88-d8-b2-d9-85-d8-ac-d9-2", "lattafa-d9-85-d8-b3-d9-83-d9-83-d8-a7-d9-86-d8-af-d9-8a-d8-b1-d9-88-d8-b2-d9-85-d8-ac-d9"], evidence: "https://lattafa.com/ar/product/%D9%85%D8%B3%D9%83-%D9%83%D8%A7%D9%86%D8%AF%D9%8A-%D8%B1%D9%88%D8%B2-%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9-%D8%AB%D9%85%D9%8A%D9%86/" },
  { keeper: "lattafa-musk-so-poudree-thameen-collection", removed: ["lattafa-musk-so-poudree-thameen-collection-2", "lattafa-d9-85-d8-b3-d9-83-d8-b3-d9-88-d8-a8-d9-88-d8-af-d8-b1-d9-8a-d9-87-d9-85-d8-ac-d9-2", "lattafa-d9-85-d8-b3-d9-83-d8-b3-d9-88-d8-a8-d9-88-d8-af-d8-b1-d9-8a-d9-87-d9-85-d8-ac-d9"], evidence: "https://lattafa.com/ar/product/%D9%85%D8%B3%D9%83-%D8%B3%D9%88-%D8%A8%D9%88%D8%AF%D8%B1%D9%8A%D9%87-%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9-%D8%AB%D9%85%D9%8A%D9%86/" },
  { keeper: "lattafa-musk-wild-vanille-thameen-collection", removed: ["lattafa-musk-wild-vanille-thameen-collection-2", "lattafa-d9-85-d8-b3-d9-83-d8-a7-d9-84-d9-81-d8-a7-d9-86-d9-8a-d9-84-d9-8a-d8-a7-d8-a7-d9-2", "lattafa-d9-85-d8-b3-d9-83-d8-a7-d9-84-d9-81-d8-a7-d9-86-d9-8a-d9-84-d9-8a-d8-a7-d8-a7-d9"], evidence: "https://lattafa.com/ar/product/%D9%85%D8%B3%D9%83-%D8%A7%D9%84%D9%81%D8%A7%D9%86%D9%8A%D9%84%D9%8A%D8%A7-%D8%A7%D9%84%D8%A8%D8%B1%D9%8A%D8%A9-%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9-%D8%AB%D9%85%D9%8A%D9%86/" },
  { keeper: "lattafa-la-collection-d-antiquites-1505", removed: ["lattafa-la-collection-d-antiquites-1505-2", "lattafa-la-collection-d-antiquites-1505-20ml", "lattafa-d9-85-d8-ac-d9-85-d9-88-d8-b9-d8-a9-d8-a7-d9-84-d8-b9-d8-b5-d9-88-d8-b1-d8-a7-d9-2", "lattafa-d9-85-d8-ac-d9-85-d9-88-d8-b9-d8-a9-d8-a7-d9-84-d8-b9-d8-b5-d9-88-d8-b1-d8-a7-d9"], evidence: "https://lattafa.com/product/la-collection-d-antiquites-1505/" },
  { keeper: "lattafa-la-collection-1910", removed: ["lattafa-la-collection-1910-2"], evidence: "https://lattafa.com/ar/product/la-collection-1910/" },
  { keeper: "lattafa-la-collection-d-antiquities-1910", removed: ["lattafa-la-collection-d-antiquities-1910-2"], evidence: "https://lattafa.com/product/la-collection-d-antiquities-1910/" },
  { keeper: "lattafa-la-collection-d-antiquites-1886-20ml", removed: ["lattafa-la-collection-d-antiquites-1886-20ml-2"], evidence: "https://lattafa.com/product/la-collection-d-antiquites-1886-20ml/" },
  { keeper: "lattafa-d9-82-d8-a7-d9-8a-d8-af-d9-85-d8-b2-d9-8a-d9-84-d8-b9-d8-b1-d9-82-200-d9-85-d9-8", removed: ["lattafa-200"], evidence: "https://lattafa.com/ar/product/%D9%82%D8%A7%D9%8A%D8%AF-%D9%85%D8%B2%D9%8A%D9%84-%D8%B9%D8%B1%D9%82-200-%D9%85%D9%84/" },
  { keeper: "lattafa-d8-b4-d9-8a-d8-ae-d8-a7-d9-84-d8-b4-d9-8a-d9-88-d8-ae-d9-84-d9-88-d9-83-d8-b3-d9", removed: ["lattafa-250"], evidence: "https://lattafa.com/ar/product/%D8%B4%D9%8A%D8%AE-%D8%A7%D9%84%D8%B4%D9%8A%D9%88%D8%AE-%D9%84%D9%88%D9%83%D8%B3-%D9%85%D8%B2%D9%8A%D9%84-%D8%B9%D8%B1%D9%82-250-%D9%85%D9%84/" },
  { keeper: "lattafa-d8-b1-d8-a6-d9-8a-d8-b3-d9-85-d8-b2-d9-8a-d9-84-d8-b9-d8-b1-d9-82-200-d9-85-d9-8", removed: ["lattafa-200-a"], evidence: "https://lattafa.com/ar/product/%D8%B1%D8%A6%D9%8A%D8%B3-%D9%85%D8%B2%D9%8A%D9%84-%D8%B9%D8%B1%D9%82-200-%D9%85%D9%84a/" },
];

const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[], b: T[]): T[] => [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== "Unknown" && (!Array.isArray(value) || value.length > 0);

async function main() {
  const fragrancePath = "data/fragrances/fragrances.json";
  const ratingPath = "data/ratings/snapshots.json";
  const relationshipPath = "data/relationships/alternatives.json";
  const brandPath = "data/brands/brands.json";
  const fragrances = JSON.parse(await readFile(fragrancePath, "utf8")) as Fragrance[];
  const snapshots = JSON.parse(await readFile(ratingPath, "utf8")) as Snapshot[];
  const relationships = JSON.parse(await readFile(relationshipPath, "utf8")) as Json[];
  const brands = JSON.parse(await readFile(brandPath, "utf8")) as Json[];
  const removedIds = new Set<string>();
  const redirects: Record<string, string> = {};
  const mergeLog: Json[] = [];
  const rejectedRatings: Json[] = [];

  for (const group of groups) {
    const keeper = fragrances.find((f) => f.id === group.keeper);
    if (!keeper) throw new Error(`Missing keeper ${group.keeper}`);
    if (keeper.brandId !== "lattafa") throw new Error(`Unexpected keeper brand ${group.keeper}`);
    const mergedIds: string[] = [];
    for (const removedId of group.removed) {
      const duplicate = fragrances.find((f) => f.id === removedId);
      if (!duplicate) throw new Error(`Missing duplicate ${removedId}`);
      if (duplicate.brandId !== keeper.brandId) throw new Error(`Brand mismatch ${removedId}`);
      removedIds.add(removedId); redirects[removedId] = keeper.id; mergedIds.push(removedId);
      keeper.sources = union(keeper.sources, [duplicate.officialUrl, ...duplicate.sources].filter((x): x is string => Boolean(x)));
      keeper.bottleSizesMl = union(keeper.bottleSizesMl, duplicate.bottleSizesMl).sort((a, b) => a - b);
      keeper.prices = union(keeper.prices, duplicate.prices);
      keeper.mainAccords = union(keeper.mainAccords, duplicate.mainAccords);
      keeper.seasons = union(keeper.seasons, duplicate.seasons);
      keeper.occasions = union(keeper.occasions, duplicate.occasions);
      keeper.similar = union(keeper.similar, duplicate.similar);
      keeper.alternatives = union(keeper.alternatives, duplicate.alternatives);
      keeper.notes = { top: union(keeper.notes.top, duplicate.notes.top), middle: union(keeper.notes.middle, duplicate.notes.middle), base: union(keeper.notes.base, duplicate.notes.base) };
      keeper.nameAliases = union(Array.isArray(keeper.nameAliases) ? keeper.nameAliases as string[] : [], [duplicate.nameEn]);
      if (/^[\u0600-\u06ff]/.test(duplicate.nameEn)) {
        keeper.nameAr = duplicate.nameAr || duplicate.nameEn;
        keeper.officialNameAr = duplicate.nameAr || duplicate.nameEn;
        keeper.nameArOrigin = "verified-arabic";
      }
      if (!keeper.image.localPath && duplicate.image.localPath) keeper.image = duplicate.image;
      else if (!keeper.image.sourceUrl && duplicate.image.sourceUrl) keeper.image = duplicate.image;
      for (const field of ["releaseYear", "concentration", "descriptionEn", "descriptionAr", "family", "gender"] as const) {
        if (!hasValue(keeper[field]) && hasValue(duplicate[field])) keeper[field] = duplicate[field];
      }
    }
    keeper.identityVerification = { status: "verified-merged-duplicate", sourceUrl: group.evidence, verifiedAt };
    mergeLog.push({ canonicalId: keeper.id, mergedIds, evidence: group.evidence, verifiedAt, reason: "Duplicate official Lattafa storefront records for one real-world product" });
  }

  const keptSnapshots: Snapshot[] = [];
  for (const snapshot of snapshots) {
    const canonicalId = redirects[snapshot.fragranceId];
    if (!canonicalId) { keptSnapshots.push(snapshot); continue; }
    const collision = keptSnapshots.find((s) => s.fragranceId === canonicalId && s.sourcePlatform === snapshot.sourcePlatform && s.sourceUrl === snapshot.sourceUrl);
    if (collision) {
      rejectedRatings.push({ ...snapshot, rejectedReason: "Conflicting duplicate-source snapshot during verified identity merge", canonicalId });
    } else {
      keptSnapshots.push({ ...snapshot, fragranceId: canonicalId });
    }
  }
  for (const rel of relationships) {
    const id = String(rel.arabianFragranceId ?? "");
    if (redirects[id]) rel.arabianFragranceId = redirects[id];
  }
  const dedupedRelationships = [...new Map(relationships.map((r) => [key(r), r])).values()];
  const keptFragrances = fragrances.filter((f) => !removedIds.has(f.id));
  const counts = new Map<string, number>();
  for (const f of keptFragrances) counts.set(f.brandId, (counts.get(f.brandId) ?? 0) + 1);
  for (const brand of brands) brand.totalFragrances = counts.get(String(brand.id)) ?? 0;

  await Promise.all([
    writeFile(fragrancePath, JSON.stringify(keptFragrances, null, 2), "utf8"),
    writeFile(ratingPath, JSON.stringify(keptSnapshots, null, 2), "utf8"),
    writeFile(relationshipPath, JSON.stringify(dedupedRelationships, null, 2), "utf8"),
    writeFile(brandPath, JSON.stringify(brands, null, 2), "utf8"),
    writeFile("data/fragrances/id-redirects.json", JSON.stringify(redirects, null, 2) + "\n", "utf8"),
    writeFile("reports/merged-fragrances.json", JSON.stringify({ generatedAt: new Date().toISOString(), merges: mergeLog, redirects, rejectedRatings }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ groups: groups.length, recordsRemoved: removedIds.size, redirects: Object.keys(redirects).length, rejectedConflictingRatings: rejectedRatings.length, endingRecords: keptFragrances.length });
}

main();
