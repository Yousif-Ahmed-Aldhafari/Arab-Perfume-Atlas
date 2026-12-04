import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string; brandId: string; nameEn: string; officialUrl: string | null; sources: string[];
  bottleSizesMl: number[]; prices: Json[]; mainAccords: string[]; seasons: string[]; occasions: string[];
  similar: Json[]; alternatives: Json[]; notes: { top: string[]; middle: string[]; base: string[] };
  image: { localPath: string | null; sourceUrl: string | null };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const pairs = [
  { keeper: "armaf-ventana", removed: "armaf-ventana-pour-homme", name: "Ventana Pour Homme", url: "https://armaf.com/products/ventana-pour-homme" },
  { keeper: "lattafa-badee-al-oud-honor-glory", removed: "lattafa-badee-al-oud-honor-and-glory", name: "Badee Al Oud Honor & Glory", url: "https://lattafa.com/product/badee-al-oud-honor-and-glory" },
  { keeper: "lattafa-teriaq-intense", removed: "lattafa-lattafa-teriaq-intense", name: "Teriaq Intense", url: "https://lattafa.com/product/lattafa-teriaq-intense" },
  { keeper: "lattafa-fakhar-black", removed: "lattafa-fakhar-lattafa-men", name: "Fakhar Lattafa Men", url: "https://lattafa.com/product/fakhar-lattafa-men" },
  { keeper: "lattafa-ramz-silver", removed: "lattafa-ramz-lattafa-silver", name: "Ramz Lattafa Silver", url: "https://lattafa.com/product/ramz-lattafa-silver" },
  { keeper: "lattafa-ameer-al-oud-intense-oud", removed: "lattafa-ameer-al-oudh-intense", name: "Ameer Al Oudh Intense", url: "https://lattafa.com/product/ameer-al-oudh-intense" },
  { keeper: "lattafa-fakhar-rose", removed: "lattafa-fakhar-lattafa-women", name: "Fakhar Lattafa Women", url: "https://lattafa.com/product/fakhar-lattafa-women" },
];
const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[] = [], b: T[] = []): T[] => [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== "Unknown" && (!Array.isArray(value) || value.length > 0);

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
  const removedIds = new Set<string>();
  const merges: Json[] = [];

  for (const pair of pairs) {
    const keeper = fragrances.find((f) => f.id === pair.keeper);
    const duplicate = fragrances.find((f) => f.id === pair.removed);
    if (keeper && !duplicate && redirects[pair.removed] === keeper.id) continue;
    if (!keeper || !duplicate) throw new Error(`Missing pair ${pair.keeper} / ${pair.removed}`);
    if (keeper.brandId !== duplicate.brandId) throw new Error(`Brand mismatch for ${pair.removed}`);
    const previousNames = [keeper.nameEn, duplicate.nameEn];
    keeper.nameEn = pair.name;
    keeper.officialNameEn = pair.name;
    keeper.originalRetailerTitle = duplicate.nameEn;
    keeper.nameAliases = union(Array.isArray(keeper.nameAliases) ? keeper.nameAliases as string[] : [], previousNames);
    keeper.officialUrl = pair.url;
    keeper.sources = union(keeper.sources, [pair.url, ...duplicate.sources]);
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
    keeper.identityVerification = { status: "verified-merged-official-url-duplicate", sourceUrl: pair.url, verifiedAt };
    removedIds.add(duplicate.id); redirects[duplicate.id] = keeper.id;
    merges.push({ canonicalId: keeper.id, mergedIds: [duplicate.id], previousNames, canonicalName: pair.name, evidence: pair.url, verifiedAt, reason: "Duplicate records resolve to one official product page and identity" });
  }

  const kingdomWomen = fragrances.find((f) => f.id === "lattafa-kingdom-women");
  if (!kingdomWomen) throw new Error("Missing Kingdom Women record");
  const incorrectUrl = "https://lattafa.com/product/kingdom-men";
  const correctUrl = "https://lattafa.com/product/kingdom-women/";
  kingdomWomen.officialUrl = correctUrl;
  kingdomWomen.sources = union(
    kingdomWomen.sources.filter((url) => url.replace(/\/$/, "") !== incorrectUrl),
    [correctUrl],
  );
  kingdomWomen.identityVerification = { status: "verified-distinct-corrected-source", sourceUrl: correctUrl, verifiedAt };

  const rejectedRatings = [...(previousReport.rejectedRatings ?? [])];
  const keptSnapshots: Snapshot[] = [];
  for (const snapshot of snapshots) {
    const canonicalId = redirects[snapshot.fragranceId];
    if (!canonicalId) { keptSnapshots.push(snapshot); continue; }
    const collision = keptSnapshots.find((s) => s.fragranceId === canonicalId && s.sourcePlatform === snapshot.sourcePlatform && s.sourceUrl === snapshot.sourceUrl);
    if (collision) rejectedRatings.push({ ...snapshot, canonicalId, rejectedReason: "Duplicate-source snapshot after official identity merge" });
    else keptSnapshots.push({ ...snapshot, fragranceId: canonicalId });
  }
  for (const relationship of relationships) {
    const id = String(relationship.arabianFragranceId ?? "");
    if (redirects[id]) relationship.arabianFragranceId = redirects[id];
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
    writeFile(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), merges: [...(previousReport.merges ?? []), ...merges], redirects, rejectedRatings }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ mergedGroups: pairs.length, correctedDistinctSources: 1, endingRecords: keptFragrances.length });
}

main();
