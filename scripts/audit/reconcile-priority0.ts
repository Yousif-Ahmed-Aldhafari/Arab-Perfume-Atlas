import { mkdir, readFile, writeFile } from "node:fs/promises";

type Brand = {
  id: string;
  nameEn: string;
  totalFragrances: number;
};

type Fragrance = {
  id: string;
  brand: string;
  brandId: string;
  nameEn: string;
  nameAr: string | null;
  gender: string;
  concentration: string | null;
  bottleSizesMl: number[];
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  notesMode?: string;
  mainAccords: string[];
  family: string | null;
  prices: Array<{ min: number; max: number; currency: string }>;
  image: {
    localPath: string | null;
    sourceUrl: string | null;
    licenseStatus: string;
    verified: boolean;
  };
  officialUrl: string | null;
  sources: string[];
  similar: unknown[];
  productCategory?: "fragrance" | "gift-set" | "sample-tester" | "home-fragrance" | "personal-care";
  verificationStatus: string;
  dataTier?: string;
};

function stripIdentity(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(?:ml|oz|fl\.?\s*oz|g|gm)\b/gi, "")
    .replace(
      /\b(extrait de parfum|eau de parfum|eau de toilette|eau de cologne|parfum|edp|edt|edc|spray|perfume|fragrance|for men|for women|unisex|men|women|by [a-z0-9 '&-]+)\b/gi,
      "",
    )
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

function classifyProduct(name: string): Fragrance["productCategory"] {
  const t = name.toLowerCase();
  if (/\b(gift\s*set|discovery\s*set|bundle|duo|trio|coffret)\b|طقم هدايا|مجموعة هدايا/.test(t)) return "gift-set";
  if (/\b(sample|tester|decant|vial|miniature|2ml|3ml|5ml)\b/.test(t)) return "sample-tester";
  if (
    /\b(bakhoor|bakhour|bukhoor|incense|room\s*spray|air\s*freshener|diffuser|candle|muattar|mabkhara|oud\s*chips)\b/.test(
      t,
    )
    || /معطر جو|بخور|مبخرة|فواحة/.test(t)
  ) {
    return "home-fragrance";
  }
  if (/\b(body\s*(?:mist|spray|lotion)|hair\s*(?:mist|spray)|deodorant|deo|roll[ -]?on|shower\s*gel|hand\s*cream)\b|مزيل عرق|بخاخ الشعر|لوشن|جل الاستحمام|كريم اليد/.test(t)) {
    return "personal-care";
  }
  return "fragrance";
}

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as Brand[];
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Fragrance[];
  const snapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as Array<{ fragranceId: string }>;
  const ratedIds = new Set(snapshots.map((s) => s.fragranceId));

  const canonicalByKey = new Map<string, Fragrance>();
  const kept: Fragrance[] = [];

  let removedPromoDummy = 0;
  let mergedDuplicates = 0;
  const categoryCounts: Record<string, number> = {
    fragrance: 0,
    "gift-set": 0,
    "sample-tester": 0,
    "home-fragrance": 0,
    "personal-care": 0,
  };
  const mergedSamples: Array<{ keptId: string; mergedId: string; name: string }> = [];

  // Process core-validated and official records first so they win canonical identity
  const sorted = [...frags].sort((a, b) => {
    const score = (x: Fragrance) =>
      (x.dataTier === "core-validated" ? 100 : 0) +
      (ratedIds.has(x.id) ? 50 : 0) +
      (x.similar.length > 0 ? 30 : 0) +
      (x.verificationStatus === "verified-official" ? 20 : 0);
    return score(b) - score(a);
  });

  for (const f of sorted) {
    if (
      f.dataTier !== "core-validated" &&
      /sca_clone_freegift|free-gift|free\s*gift/i.test(`${f.id} ${f.nameEn}`)
    ) {
      removedPromoDummy += 1;
      continue;
    }

    f.productCategory =
      f.dataTier === "core-validated" ? "fragrance" : classifyProduct(f.nameEn);

    const normName = stripIdentity(f.nameEn);
    const key = `${f.brandId}::${normName}`;

    // Never merge core-validated, rated, or relationship-linked records as duplicates
    const isProtected =
      f.dataTier === "core-validated" || ratedIds.has(f.id) || f.similar.length > 0;

    const existing = normName.length >= 3 ? canonicalByKey.get(key) : undefined;
    if (existing && !isProtected) {
      mergedDuplicates += 1;
      if (mergedSamples.length < 25) {
        mergedSamples.push({ keptId: existing.id, mergedId: f.id, name: f.nameEn });
      }
      // Merge valuable metadata into canonical record
      for (const sz of f.bottleSizesMl || []) {
        if (!existing.bottleSizesMl.includes(sz)) existing.bottleSizesMl.push(sz);
      }
      existing.bottleSizesMl.sort((a, b) => a - b);
      if (existing.prices.length === 0 && f.prices.length > 0) existing.prices = f.prices;
      if (
        existing.notesMode !== "pyramid" &&
        f.notesMode === "pyramid" &&
        (f.notes.top.length || f.notes.middle.length || f.notes.base.length)
      ) {
        existing.notes = f.notes;
        existing.notesMode = "pyramid";
      }
      if (existing.mainAccords.length === 0 && f.mainAccords.length > 0) {
        existing.mainAccords = f.mainAccords;
      }
      if (!existing.descriptionEn && f.descriptionEn) existing.descriptionEn = f.descriptionEn;
      if (existing.gender === "Unknown" && f.gender !== "Unknown") existing.gender = f.gender;
      if (!existing.image.localPath && !existing.image.sourceUrl && f.image.sourceUrl) {
        existing.image = f.image;
      }
      for (const src of f.sources || []) {
        if (!existing.sources.includes(src)) existing.sources.push(src);
      }
      continue;
    }

    if (normName.length >= 3 && !existing) {
      canonicalByKey.set(key, f);
    }
    kept.push(f);
    categoryCounts[f.productCategory || "fragrance"] += 1;
  }

  // Update brand counts
  const countByBrand = new Map<string, number>();
  for (const f of kept) {
    countByBrand.set(f.brandId, (countByBrand.get(f.brandId) || 0) + 1);
  }
  for (const b of brands) b.totalFragrances = countByBrand.get(b.id) || 0;

  await writeFile("data/brands/brands.json", JSON.stringify(brands, null, 2), "utf8");
  await writeFile("data/fragrances/fragrances.json", JSON.stringify(kept, null, 2), "utf8");

  const audit = {
    auditedAt: new Date().toISOString(),
    startingCount: frags.length,
    endingUniqueCount: kept.length,
    removedPromoDummy,
    mergedSizeAndRetailerDuplicates: mergedDuplicates,
    categoryCounts,
    mergedSamples,
  };
  await mkdir("reports", { recursive: true });
  await writeFile("reports/priority0-reconciliation.json", JSON.stringify(audit, null, 2), "utf8");
  console.log(JSON.stringify(audit, null, 2));
}

main();
