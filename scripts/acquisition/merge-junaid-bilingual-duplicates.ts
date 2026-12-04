import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string;
  brandId: string;
  nameEn: string;
  nameAr: string | null;
  officialUrl: string | null;
  sources: string[];
  productCategory: string;
  bottleSizesMl: number[];
  prices: Json[];
  notes: { top: string[]; middle: string[]; base: string[] };
  mainAccords: string[];
  seasons: string[];
  occasions: string[];
  similar: Json[];
  alternatives: Json[];
  image: { localPath: string | null; sourceUrl: string | null };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[] = [], b: T[] = []): T[] =>
  [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) =>
  value !== null && value !== undefined && value !== "" && value !== "Unknown" &&
  (!Array.isArray(value) || value.length > 0);
const isArabic = (value: string) => /[\u0600-\u06ff]/.test(value);

function cleanEnglishName(title: string) {
  return title
    .replace(/\s+For\s+(?:Him|Her)(?:\s+And\s+(?:Him|Her))?.*$/i, "")
    .replace(/\s+(?:\d+(?:\.\d+)?\s*)?(?:Ml|Grams?|Tola)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanArabicName(title: string) {
  return title
    .split(/\s+-\s+/)[0]
    .replace(/\s+\d+(?:[.,]\d+)?\s*(?:مل|جم|تولا|توله)\s*$/u, "")
    .replace(/^عطر\s+/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function main() {
  const fragrancePath = "data/fragrances/fragrances.json";
  const ratingPath = "data/ratings/snapshots.json";
  const relationshipPath = "data/relationships/alternatives.json";
  const brandPath = "data/brands/brands.json";
  const redirectPath = "data/fragrances/id-redirects.json";
  const mergedReportPath = "reports/merged-fragrances.json";
  const fragrances = JSON.parse(await readFile(fragrancePath, "utf8")) as Fragrance[];
  const snapshots = JSON.parse(await readFile(ratingPath, "utf8")) as Snapshot[];
  const relationships = JSON.parse(await readFile(relationshipPath, "utf8")) as Json[];
  const brands = JSON.parse(await readFile(brandPath, "utf8")) as Json[];
  const redirects = JSON.parse(await readFile(redirectPath, "utf8")) as Record<string, string>;
  const previousReport = JSON.parse(await readFile(mergedReportPath, "utf8")) as {
    merges?: Json[]; rejectedRatings?: Json[];
  };

  const byUrl = new Map<string, Fragrance[]>();
  for (const fragrance of fragrances) {
    if (fragrance.brandId !== "junaid-perfumes" || !fragrance.officialUrl) continue;
    const group = byUrl.get(fragrance.officialUrl) ?? [];
    group.push(fragrance);
    byUrl.set(fragrance.officialUrl, group);
  }

  const groups = [...byUrl.entries()].filter(([, records]) =>
    records.length === 2 && records.some((r) => r.id.endsWith("-2")) &&
    records.some((r) => isArabic(r.nameEn)) && records.some((r) => !isArabic(r.nameEn)),
  );
  if (groups.length !== 0 && groups.length !== 241) {
    throw new Error(`Expected either 241 initial pairs or an idempotent rerun, found ${groups.length}`);
  }

  const removedIds = new Set<string>();
  const mergeLog: Json[] = [];
  for (const [sourceUrl, records] of groups) {
    const keeper = records.find((r) => !isArabic(r.nameEn));
    const duplicate = records.find((r) => isArabic(r.nameEn));
    if (!keeper || !duplicate) throw new Error(`Language pair not found for ${sourceUrl}`);
    if (redirects[duplicate.id] && redirects[duplicate.id] !== keeper.id) {
      throw new Error(`Conflicting redirect for ${duplicate.id}`);
    }

    const previousEnglishTitle = keeper.nameEn;
    const previousArabicTitle = duplicate.nameEn;
    const canonicalEnglish = cleanEnglishName(previousEnglishTitle);
    const canonicalArabic = cleanArabicName(previousArabicTitle);
    keeper.nameEn = canonicalEnglish || previousEnglishTitle;
    keeper.officialNameEn = keeper.nameEn;
    keeper.nameAr = canonicalArabic || duplicate.nameAr || previousArabicTitle;
    keeper.officialNameAr = keeper.nameAr;
    keeper.nameArOrigin = "official-arabic";
    keeper.originalRetailerTitle = previousEnglishTitle;
    keeper.nameAliases = union(
      Array.isArray(keeper.nameAliases) ? keeper.nameAliases as string[] : [],
      [previousEnglishTitle, previousArabicTitle, duplicate.nameAr]
        .filter((x): x is string => Boolean(x) && isArabic(String(x))),
    );
    keeper.sources = union(keeper.sources, [sourceUrl, ...duplicate.sources]);
    keeper.bottleSizesMl = union(keeper.bottleSizesMl, duplicate.bottleSizesMl).sort((a, b) => a - b);
    keeper.prices = union(keeper.prices, duplicate.prices);
    keeper.mainAccords = union(keeper.mainAccords, duplicate.mainAccords);
    keeper.seasons = union(keeper.seasons, duplicate.seasons);
    keeper.occasions = union(keeper.occasions, duplicate.occasions);
    keeper.similar = union(keeper.similar, duplicate.similar);
    keeper.alternatives = union(keeper.alternatives, duplicate.alternatives);
    keeper.notes = {
      top: union(keeper.notes.top, duplicate.notes.top),
      middle: union(keeper.notes.middle, duplicate.notes.middle),
      base: union(keeper.notes.base, duplicate.notes.base),
    };
    if (!keeper.image.localPath && duplicate.image.localPath) keeper.image = duplicate.image;
    else if (!keeper.image.sourceUrl && duplicate.image.sourceUrl) keeper.image = duplicate.image;
    for (const field of ["releaseYear", "concentration", "descriptionEn", "descriptionAr", "family", "gender"] as const) {
      if (!hasValue(keeper[field]) && hasValue(duplicate[field])) keeper[field] = duplicate[field];
    }
    if (keeper.productCategory !== duplicate.productCategory) {
      const categories = new Set([keeper.productCategory, duplicate.productCategory]);
      if (categories.has("home-fragrance")) keeper.productCategory = "home-fragrance";
      else throw new Error(`Unresolved category conflict for ${sourceUrl}`);
    }
    keeper.identityVerification = {
      status: "verified-merged-bilingual-duplicate",
      sourceUrl,
      verifiedAt,
    };
    removedIds.add(duplicate.id);
    redirects[duplicate.id] = keeper.id;
    mergeLog.push({
      canonicalId: keeper.id,
      mergedIds: [duplicate.id],
      previousEnglishTitle,
      previousArabicTitle,
      canonicalEnglish: keeper.nameEn,
      canonicalArabic: keeper.nameAr,
      evidence: sourceUrl,
      verifiedAt,
      reason: "Same official Junaid product URL acquired once per storefront language",
    });
  }

  const rejectedRatings = [...(previousReport.rejectedRatings ?? [])];
  const keptSnapshots: Snapshot[] = [];
  for (const snapshot of snapshots) {
    const canonicalId = redirects[snapshot.fragranceId];
    if (!canonicalId) { keptSnapshots.push(snapshot); continue; }
    const collision = keptSnapshots.find((s) => s.fragranceId === canonicalId &&
      s.sourcePlatform === snapshot.sourcePlatform && s.sourceUrl === snapshot.sourceUrl);
    if (collision) rejectedRatings.push({ ...snapshot, canonicalId, rejectedReason: "Duplicate-source snapshot after bilingual identity merge" });
    else keptSnapshots.push({ ...snapshot, fragranceId: canonicalId });
  }
  for (const relationship of relationships) {
    const id = String(relationship.arabianFragranceId ?? "");
    if (redirects[id]) relationship.arabianFragranceId = redirects[id];
  }
  const keptFragrances = fragrances.filter((f) => !removedIds.has(f.id));
  for (const fragrance of keptFragrances) {
    if ((fragrance.identityVerification as Json | undefined)?.status !== "verified-merged-bilingual-duplicate") continue;
    fragrance.nameAliases = (Array.isArray(fragrance.nameAliases) ? fragrance.nameAliases as string[] : [])
      .filter((alias) => !/^\d+(?:[.,]\d+)?$/.test(alias.trim()));
  }
  const counts = new Map<string, number>();
  for (const fragrance of keptFragrances) counts.set(fragrance.brandId, (counts.get(fragrance.brandId) ?? 0) + 1);
  for (const brand of brands) brand.totalFragrances = counts.get(String(brand.id)) ?? 0;

  await Promise.all([
    writeFile(fragrancePath, JSON.stringify(keptFragrances, null, 2), "utf8"),
    writeFile(ratingPath, JSON.stringify(keptSnapshots, null, 2), "utf8"),
    writeFile(relationshipPath, JSON.stringify([...new Map(relationships.map((r) => [key(r), r])).values()], null, 2), "utf8"),
    writeFile(brandPath, JSON.stringify(brands, null, 2), "utf8"),
    writeFile(redirectPath, JSON.stringify(redirects, null, 2) + "\n", "utf8"),
    writeFile(mergedReportPath, JSON.stringify({
      generatedAt: new Date().toISOString(),
      merges: [...(previousReport.merges ?? []), ...mergeLog],
      redirects,
      rejectedRatings,
    }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ groups: groups.length, recordsRemoved: removedIds.size, endingRecords: keptFragrances.length });
}

main();
