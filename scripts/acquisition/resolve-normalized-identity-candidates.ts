import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & {
  id: string; brandId: string; nameEn: string; nameAr: string | null; officialUrl: string | null;
  sources: string[]; productCategory: string; bottleSizesMl: number[]; prices: Json[];
  mainAccords: string[]; seasons: string[]; occasions: string[]; similar: Json[]; alternatives: Json[];
  notes: { top: string[]; middle: string[]; base: string[] };
  image: { localPath: string | null; sourceUrl: string | null };
};
type Snapshot = Json & { fragranceId: string; sourcePlatform: string; sourceUrl: string };

const verifiedAt = "2026-11-30";
const key = (value: unknown) => JSON.stringify(value);
const union = <T>(a: T[] = [], b: T[] = []): T[] => [...new Map([...a, ...b].map((x) => [key(x), x])).values()];
const hasValue = (value: unknown) => value !== null && value !== undefined && value !== "" && value !== "Unknown" && (!Array.isArray(value) || value.length > 0);

const mergePlans = [
  {
    keeper: "lattafa-ameerat-al-arab-all-over-spray",
    removed: "lattafa-ameerat-al-arab-all-over-spray-2",
    reason: "Same official Lattafa product and identical official image",
    category: "personal-care",
  },
  {
    keeper: "junaid-perfumes-her-collection-for-her-western-collection-50-ml-1",
    removed: "junaid-perfumes-her-collection-for-her-western-collection-50-ml",
    reason: "Duplicate Junaid Her Collection listing; current official page documents the same 50 ml three-fragrance set",
    category: "gift-set",
  },
  {
    keeper: "junaid-perfumes-natural-oud-laos-20-tola",
    removed: "junaid-perfumes-natural-oud-laos-10-tola",
    reason: "Same official Natural Oud Laos incense offered as 10- and 20-tola weight variants",
    category: "home-fragrance",
  },
];

const distinctGroups: string[][] = [
  ["ajmal-ajmal-amber-santal-eau-de-perfume-100ml-long-lasting-scent-spray-perfume-gift-for-", "ajmal-amber-santal"],
  ["zakat-acqua-di-gio-eau-de-parfum-type", "zakat-acqua-di-gio-type", "zakat-copy-of-acqua-di-gio-type"],
  ["al-rehab-oud-rose-air-freshener", "al-rehab-oud-rose"],
  ["ajmal-mystic-wave-for-her-edp", "ajmal-mystic-wave-for-him-edp"],
  ["ajmal-enchanted-for-her-edp", "ajmal-enchanted-for-him-edp"],
  ["ajmal-delightful-musk-gift-pack-for-her", "ajmal-delightful-musk-gift-pack-for-him"],
  ["ajmal-ajmal-best-seller-gift-pack-for-her", "ajmal-ajmal-best-seller-gift-pack-for-him"],
  ["arabiyat-prestige-marasi-for-her-edp-100ml", "arabiyat-prestige-marasi-for-him-eau-de-parfum-100-ml"],
  ["junaid-perfumes-musk-for-him-and-her-western-perfume-oil-12-ml", "junaid-perfumes-musk-for-her-western-perfume-50-ml"],
  ["junaid-perfumes-thulooj-for-her-western-perfume-150-ml", "junaid-perfumes-thulooj-for-her-40-grams"],
  ["junaid-perfumes-asala-for-him-and-her-arabic-collection-6-ml", "junaid-perfumes-asala-for-him-and-her-arabic-fragrance"],
  ["junaid-perfumes-rimaal-for-him-and-her-western-perfume-200-ml", "junaid-perfumes-rimaal-for-him-her-western-perfume-oil-21-ml"],
  ["junaid-perfumes-musk-collection-for-him-and-her-perfume-spray-collection-30-ml", "junaid-perfumes-musk-collection-for-him-and-her-10-ml"],
  ["junaid-perfumes-aseel-for-him-and-her-arabic-perfume-100-ml", "junaid-perfumes-aseel-for-him-her-western-arabic-perfume-100-ml"],
  ["junaid-perfumes-oud-hindi-for-him-and-her-arabic-perfume-50-ml", "junaid-perfumes-oud-hindi-for-him-her-arabic-oil-3-ml"],
  ["junaid-perfumes-moattar-dhahab-for-her-150-ml", "junaid-perfumes-moattar-dhahab-for-him-100-ml", "junaid-perfumes-moattar-dhahab-for-her-french-perfume-100-ml"],
  ["junaid-perfumes-razji-for-him-and-her-perfume-oil-6-ml", "junaid-perfumes-razji-for-him-and-her-100-ml"],
  ["janan-jannan-wasim-akram-502-eau-de-parfum-100ml", "janan-janan-wasim-akram-502-for-her"],
  ["arabiyat-prestige-la-di-da-for-her-eau-de-parfum-spray-by-arabiyat-prestige-100ml-3-4oz", "arabiyat-prestige-la-di-da-for-him-eau-de-parfum-spray-by-arabiyat-prestige-100ml-3-4oz"],
];

async function main() {
  const fragrancePath = "data/fragrances/fragrances.json";
  const ratingPath = "data/ratings/snapshots.json";
  const relationshipPath = "data/relationships/alternatives.json";
  const brandPath = "data/brands/brands.json";
  const redirectPath = "data/fragrances/id-redirects.json";
  const reportPath = "reports/merged-fragrances.json";
  const fragrances = JSON.parse(await readFile(fragrancePath, "utf8")) as Fragrance[];
  let snapshots = JSON.parse(await readFile(ratingPath, "utf8")) as Snapshot[];
  const relationships = JSON.parse(await readFile(relationshipPath, "utf8")) as Json[];
  const brands = JSON.parse(await readFile(brandPath, "utf8")) as Json[];
  const redirects = JSON.parse(await readFile(redirectPath, "utf8")) as Record<string, string>;
  const previousReport = JSON.parse(await readFile(reportPath, "utf8")) as { merges?: Json[]; rejectedRatings?: Json[]; exclusions?: Json[] };
  const removedIds = new Set<string>();
  const merges: Json[] = [];

  for (const plan of mergePlans) {
    const keeper = fragrances.find((f) => f.id === plan.keeper);
    const duplicate = fragrances.find((f) => f.id === plan.removed);
    if (!keeper || !duplicate) throw new Error(`Missing merge pair ${plan.keeper} / ${plan.removed}`);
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
    if (!keeper.image.localPath && duplicate.image.localPath) keeper.image = duplicate.image;
    else if (!keeper.image.sourceUrl && duplicate.image.sourceUrl) keeper.image = duplicate.image;
    for (const field of ["releaseYear", "concentration", "descriptionEn", "descriptionAr", "family", "gender", "nameAr"] as const) {
      if (!hasValue(keeper[field]) && hasValue(duplicate[field])) (keeper as Json)[field] = duplicate[field];
    }
    keeper.productCategory = plan.category;
    keeper.identityResolution = { status: "verified-merged", evidence: keeper.officialUrl, verifiedAt, reason: plan.reason };
    if (plan.keeper.includes("natural-oud-laos")) {
      keeper.gender = "Unisex";
      keeper.nameAr = "عود طبيعي لوسي";
      keeper.officialNameAr = keeper.nameAr;
      keeper.productVariants = [
        { label: "10 Tola", weightGrams: 116.6, sourceUrl: duplicate.officialUrl },
        { label: "20 Tola", weightGrams: 240, sourceUrl: keeper.officialUrl },
      ];
    }
    removedIds.add(duplicate.id); redirects[duplicate.id] = keeper.id;
    merges.push({ canonicalId: keeper.id, mergedIds: [duplicate.id], reason: plan.reason, evidence: keeper.officialUrl, verifiedAt });
  }

  const corrections: Array<[string, Partial<Fragrance> & Json]> = [
    ["junaid-perfumes-oud-junaid-oil-for-him-and-her-arabic-oil-3-ml-copy", {
      nameEn: "Oud Siyoufi", nameAr: "عود سيوفي", officialNameEn: "Oud Siyoufi", officialNameAr: "عود سيوفي",
      gender: "Unisex", concentration: "Perfume Oil", bottleSizesMl: [3],
      identityResolution: { status: "verified-corrected-identity", evidence: "https://www.junaidperfumes.com/products/oud-junaid-oil-for-him-and-her-arabic-oil-3-ml-copy", verifiedAt },
    }],
    ["junaid-perfumes-blue-luxury-for-him-and-her-perfume-spray-collection-200-ml-copy", {
      nameEn: "Oud Collection", nameAr: "مجموعة عود كولكشن", officialNameEn: "Oud Collection", officialNameAr: "مجموعة عود كولكشن",
      bottleSizesMl: [50], productCategory: "gift-set",
      identityResolution: { status: "verified-corrected-identity", evidence: "https://www.junaidperfumes.com/products/blue-luxury-for-him-and-her-perfume-spray-collection-200-ml-copy", verifiedAt },
    }],
  ];
  for (const [id, values] of corrections) {
    const fragrance = fragrances.find((f) => f.id === id);
    if (!fragrance) throw new Error(`Missing correction record ${id}`);
    fragrance.nameAliases = union(Array.isArray(fragrance.nameAliases) ? fragrance.nameAliases as string[] : [], [fragrance.nameEn]);
    Object.assign(fragrance, values);
  }

  for (const ids of distinctGroups) {
    for (const id of ids) {
      const fragrance = fragrances.find((f) => f.id === id);
      if (!fragrance) throw new Error(`Missing reviewed record ${id}`);
      fragrance.identityResolution = { status: "verified-distinct-variant", evidence: fragrance.officialUrl, verifiedAt, reason: "Distinct official URL with gender, concentration, product form, or edition evidence" };
    }
  }
  for (const id of ["ajmal-delightful-musk-gift-pack-for-her", "ajmal-delightful-musk-gift-pack-for-him", "ajmal-ajmal-best-seller-gift-pack-for-her", "ajmal-ajmal-best-seller-gift-pack-for-him", "junaid-perfumes-asala-for-him-and-her-arabic-collection-6-ml", "junaid-perfumes-musk-collection-for-him-and-her-perfume-spray-collection-30-ml"]) {
    const fragrance = fragrances.find((f) => f.id === id); if (fragrance) fragrance.productCategory = "gift-set";
  }
  const oudRoseAir = fragrances.find((f) => f.id === "al-rehab-oud-rose-air-freshener"); if (oudRoseAir) oudRoseAir.productCategory = "home-fragrance";

  const excludedIds = new Set(["al-rehab-perfume", "al-rehab-unisex-perfume"]);
  snapshots = snapshots.map((snapshot) => snapshot.fragranceId === "al-rehab-perfume" ? { ...snapshot, fragranceId: "al-rehab-choco-musk-3" } : snapshot)
    .filter((snapshot) => !excludedIds.has(snapshot.fragranceId));
  const exclusions = [...(previousReport.exclusions ?? []),
    { id: "al-rehab-perfume", reason: "Product-tag index ingested as a fragrance; attached Parfumo snapshot reassigned to its explicit Choco Musk identity", evidence: "https://www.alrehab.com/product-tag/perfume/", verifiedAt },
    { id: "al-rehab-unisex-perfume", reason: "Product-tag index ingested as a fragrance rather than a real-world product", evidence: "https://www.alrehab.com/product-tag/unisex-perfume/", verifiedAt },
  ];
  const allRemoved = new Set([...removedIds, ...excludedIds]);
  for (const relationship of relationships) {
    const id = String(relationship.arabianFragranceId ?? "");
    if (redirects[id]) relationship.arabianFragranceId = redirects[id];
  }
  const keptRelationships = relationships.filter((r) => !excludedIds.has(String(r.arabianFragranceId ?? "")));
  const keptFragrances = fragrances.filter((f) => !allRemoved.has(f.id));
  const counts = new Map<string, number>();
  for (const fragrance of keptFragrances) counts.set(fragrance.brandId, (counts.get(fragrance.brandId) ?? 0) + 1);
  for (const brand of brands) brand.totalFragrances = counts.get(String(brand.id)) ?? 0;
  await Promise.all([
    writeFile(fragrancePath, JSON.stringify(keptFragrances, null, 2), "utf8"),
    writeFile(ratingPath, JSON.stringify(snapshots, null, 2), "utf8"),
    writeFile(relationshipPath, JSON.stringify([...new Map(keptRelationships.map((r) => [key(r), r])).values()], null, 2), "utf8"),
    writeFile(brandPath, JSON.stringify(brands, null, 2), "utf8"),
    writeFile(redirectPath, JSON.stringify(redirects, null, 2) + "\n", "utf8"),
    writeFile(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), merges: [...(previousReport.merges ?? []), ...merges], redirects, rejectedRatings: previousReport.rejectedRatings ?? [], exclusions }, null, 2) + "\n", "utf8"),
  ]);
  console.log({ mergedGroups: mergePlans.length, excludedNonProducts: excludedIds.size, correctedIdentities: corrections.length, reviewedDistinctGroups: distinctGroups.length, endingRecords: keptFragrances.length });
}

main();
