import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string; brandId: string; nameEn: string; officialUrl: string | null;
  sources: string[]; bottleSizesMl: number[]; prices: Json[];
  notes: { top: string[]; middle: string[]; base: string[] };
  mainAccords: string[]; seasons: string[]; occasions: string[];
  similar: Json[]; alternatives: Json[];
  image: { localPath: string | null; sourceUrl: string | null };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const subbrands = new Set(["ministry-of-oud", "north-stag", "emir", "pendora-scents", "ithra-dubai"]);
const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[] = [], b: T[] = []): T[] =>
  [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== "Unknown" && (!Array.isArray(value) || value.length > 0);

function titleCase(value: string) {
  const roman = /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV)$/i;
  return value.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, prefix, letter) => prefix + letter.toUpperCase())
    .split(" ").map((word) => roman.test(word) ? word.toUpperCase() : word).join(" ");
}

function cleanName(title: string, brandId: string) {
  let value = title.replace(/\s+/g, " ").trim();
  if (brandId === "ministry-of-oud") value = value.replace(/^MINISTRY OF OUD\s*[-–]\s*/i, "").replace(/^MINISTRY OF OUD\s+/i, "").replace(/^50ML\s+/i, "");
  if (brandId === "north-stag") value = value.replace(/^NORTH STAG\s+/i, "").replace(/\s*,\s*NORTH STAG(?:\s+100ML)?$/i, "");
  if (brandId === "emir") value = value.replace(/\s+EMIR(?:\s+FACTORY EDITION)?\.?$/i, "");
  if (brandId === "pendora-scents") value = value.replace(/\s+PENDORA$/i, "");
  if (brandId === "ithra-dubai") value = value.replace(/\s+100ML\s*-\s*ITHRA DUBAI MUSK$/i, "");
  return titleCase(value.trim());
}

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
  const previousReport = JSON.parse(await readFile(reportPath, "utf8")) as { merges?: Json[]; rejectedRatings?: Json[] };

  const byUrl = new Map<string, Fragrance[]>();
  for (const fragrance of fragrances) {
    if (!fragrance.officialUrl) continue;
    const records = byUrl.get(fragrance.officialUrl) ?? [];
    records.push(fragrance); byUrl.set(fragrance.officialUrl, records);
  }
  const groups = [...byUrl.entries()].filter(([, records]) => records.length === 2 &&
    records.some((r) => r.brandId === "paris-corner" || r.brandId === "ard-al-zaafaran") &&
    records.some((r) => subbrands.has(r.brandId)));
  if (groups.length !== 0 && groups.length !== 63) throw new Error(`Expected 63 initial pairs or an idempotent rerun, found ${groups.length}`);

  const removedIds = new Set<string>();
  const merges: Json[] = [];
  for (const [sourceUrl, records] of groups) {
    const keeper = records.find((r) => subbrands.has(r.brandId));
    const duplicate = records.find((r) => r !== keeper);
    if (!keeper || !duplicate) throw new Error(`Invalid pair at ${sourceUrl}`);
    const originalTitle = keeper.nameEn;
    keeper.nameEn = cleanName(originalTitle, keeper.brandId);
    keeper.officialNameEn = keeper.nameEn;
    keeper.originalRetailerTitle = originalTitle;
    keeper.nameAliases = union(Array.isArray(keeper.nameAliases) ? keeper.nameAliases as string[] : [], [originalTitle, duplicate.nameEn]);
    keeper.sources = union(keeper.sources, [sourceUrl, ...duplicate.sources]);
    keeper.bottleSizesMl = union(keeper.bottleSizesMl, duplicate.bottleSizesMl).sort((a, b) => a - b);
    keeper.prices = union(keeper.prices, duplicate.prices);
    keeper.mainAccords = union(keeper.mainAccords, duplicate.mainAccords);
    keeper.seasons = union(keeper.seasons, duplicate.seasons);
    keeper.occasions = union(keeper.occasions, duplicate.occasions);
    keeper.similar = union(keeper.similar, duplicate.similar);
    keeper.alternatives = union(keeper.alternatives, duplicate.alternatives);
    keeper.notes = { top: union(keeper.notes.top, duplicate.notes.top), middle: union(keeper.notes.middle, duplicate.notes.middle), base: union(keeper.notes.base, duplicate.notes.base) };
    if (!keeper.image.localPath && duplicate.image.localPath) keeper.image = duplicate.image;
    else if (!keeper.image.sourceUrl && duplicate.image.sourceUrl) keeper.image = duplicate.image;
    for (const field of ["releaseYear", "concentration", "descriptionEn", "descriptionAr", "family", "gender", "nameAr"] as const) {
      if (!hasValue(keeper[field]) && hasValue(duplicate[field])) keeper[field] = duplicate[field];
    }
    if (/FACTORY EDITION/i.test(originalTitle)) keeper.edition = "Factory Edition";
    if (/\bSET(?: OF THREE)?\b/i.test(originalTitle)) keeper.productCategory = "gift-set";
    keeper.identityVerification = { status: "verified-merged-parent-subbrand-duplicate", sourceUrl, verifiedAt };
    removedIds.add(duplicate.id); redirects[duplicate.id] = keeper.id;
    merges.push({ canonicalId: keeper.id, mergedIds: [duplicate.id], previousName: originalTitle, canonicalName: keeper.nameEn, evidence: sourceUrl, verifiedAt, reason: "Same official storefront product acquired under both parent company and named sub-brand" });
  }

  const rejectedRatings = [...(previousReport.rejectedRatings ?? [])];
  const keptSnapshots: Snapshot[] = [];
  for (const snapshot of snapshots) {
    const canonicalId = redirects[snapshot.fragranceId];
    if (!canonicalId) { keptSnapshots.push(snapshot); continue; }
    const collision = keptSnapshots.find((s) => s.fragranceId === canonicalId && s.sourcePlatform === snapshot.sourcePlatform && s.sourceUrl === snapshot.sourceUrl);
    if (collision) rejectedRatings.push({ ...snapshot, canonicalId, rejectedReason: "Duplicate-source snapshot after parent/sub-brand identity merge" });
    else keptSnapshots.push({ ...snapshot, fragranceId: canonicalId });
  }
  for (const relationship of relationships) {
    const id = String(relationship.arabianFragranceId ?? "");
    if (redirects[id]) relationship.arabianFragranceId = redirects[id];
  }
  const keptFragrances = fragrances.filter((f) => !removedIds.has(f.id));
  for (const fragrance of keptFragrances) {
    if ((fragrance.identityVerification as Json | undefined)?.status !== "verified-merged-parent-subbrand-duplicate") continue;
    const originalTitle = String(fragrance.originalRetailerTitle ?? fragrance.nameEn);
    fragrance.nameEn = cleanName(originalTitle, fragrance.brandId);
    fragrance.officialNameEn = fragrance.nameEn;
    if (/\bSET(?: OF THREE)?\b/i.test(originalTitle)) fragrance.productCategory = "gift-set";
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
    writeFile(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), merges: [...(previousReport.merges ?? []), ...merges], redirects, rejectedRatings }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ groups: groups.length, removed: removedIds.size, endingRecords: keptFragrances.length });
}

main();
