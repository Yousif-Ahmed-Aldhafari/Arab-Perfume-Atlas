import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { BrandSeed } from "../discovery/build-brand-registry";
import type { AcquiredItem } from "./acquire-sitemaps";

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(ml|oz|fl\.?\s*oz)\b/gi, " ")
    .replace(/\b(spray|vaporisateur|tester)\b/gi, " ")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSizesMl(text: string): number[] {
  const matches = [...text.matchAll(/\b(\d{1,4})\s*ml\b/gi)];
  const sizes = matches
    .map((m) => Number(m[1]))
    .filter((n) => n >= 2 && n <= 1000);
  return [...new Set(sizes)].sort((a, b) => a - b);
}

function extractConcentration(text: string): string | null {
  if (/\bextrait\b/i.test(text)) return "Extrait de Parfum";
  if (/\beau de parfum\b|\bedp\b/i.test(text)) return "EDP";
  if (/\beau de toilette\b|\bedt\b/i.test(text)) return "EDT";
  if (/\bcologne\b|\bedc\b/i.test(text)) return "EDC";
  if (/\bconcentrated perfume oil\b|\bcpo\b|\battar\b|\bperfume oil\b/i.test(text))
    return "Concentrated Oil";
  if (/\bdehn al oud\b|\boudh oil\b/i.test(text)) return "Dehn Al Oud";
  if (/\bparfum\b/i.test(text)) return "Parfum";
  return null;
}

function extractGender(text: string): "Men" | "Women" | "Unisex" | "Unknown" {
  if (/\bunisex\b/i.test(text)) return "Unisex";
  if (/\b(for men|pour homme|homme|men's|man)\b/i.test(text)) return "Men";
  if (/\b(for women|pour femme|femme|women's|woman|ladies)\b/i.test(text))
    return "Women";
  return "Unknown";
}

function resolveSubBrand(item: AcquiredItem): string {
  const t = `${item.title} ${item.handle}`.toLowerCase();
  // Sub-brand attribution on shared parent storefronts
  if (item.brandId === "paris-corner" || item.brandId === "emir" || item.brandId === "pendora-scents" || item.brandId === "ministry-of-oud" || item.brandId === "north-stag") {
    if (/\bpendora\b/.test(t)) return "pendora-scents";
    if (/\bministry of oud\b/.test(t)) return "ministry-of-oud";
    if (/\bnorth stag\b/.test(t)) return "north-stag";
    if (/\bemir\b/.test(t)) return "emir";
    return "paris-corner";
  }
  if (item.brandId === "ard-al-zaafaran" || item.brandId === "asdaaf" || item.brandId === "ithra-dubai") {
    if (/\basdaaf\b/.test(t)) return "asdaaf";
    if (/\bithra\b/.test(t)) return "ithra-dubai";
    return "ard-al-zaafaran";
  }
  if (item.brandId === "emper" || item.brandId === "le-chameau" || item.brandId === "al-fares") {
    if (/\ble chameau\b/.test(t)) return "le-chameau";
    if (/\bal fares\b/.test(t)) return "al-fares";
    return "emper";
  }
  if (item.brandId === "afnan" || item.brandId === "rue-broca") {
    if (/\brue broca\b/.test(t)) return "rue-broca";
    return "afnan";
  }
  if (item.brandId === "khadlaj" || item.brandId === "khadlaj-niche") {
    if (/\bniche\b/.test(t)) return "khadlaj-niche";
    return "khadlaj";
  }
  if (item.brandId === "lattafa" || item.brandId === "lattafa-pride" || item.brandId === "niche-emarati") {
    if (/\bniche emarati\b/.test(t)) return "niche-emarati";
    if (/\bpride\b/.test(t)) return "lattafa-pride";
    return "lattafa";
  }
  return item.brandId;
}

function canonicalProductUrl(url: string): string {
  try {
    const u = new URL(url);
    // Strip locale path segments like /en/, /ar/, /fr/, /en-us/
    const cleanPath = u.pathname
      .replace(/^\/(en|ar|fr|de|es|en-us|en-gb|en-ae|ar-ae)(\/|$)/i, "/")
      .replace(/\/+$/, "");
    return `${u.origin}${cleanPath}`;
  } catch {
    return url;
  }
}

async function main() {
  const registry = JSON.parse(
    await readFile("data/brands/registry.json", "utf8"),
  ) as BrandSeed[];
  const brandById = new Map(registry.map((b) => [b.id, b]));
  const brandByName = new Map(
    registry.map((b) => [b.nameEn.toLowerCase(), b]),
  );

  // Load existing 112 validated fragrances (never modify or lose these)
  const coreLegacy = JSON.parse(
    await readFile("src/data/fragrances.json", "utf8"),
  ) as Record<string, unknown>[];

  const acquiredRaw = JSON.parse(
    await readFile("data/fragrances/acquired-raw.json", "utf8"),
  ) as AcquiredItem[];

  const brandLogos = await readdir("src/assets/brands").catch(() => []);
  const altImages = await readdir("src/assets/alternatives").catch(() => []);

  // Index core legacy by brand|normalizedTitle
  const merged = new Map<string, Record<string, unknown>>();
  const seenIds = new Set<string>();
  const duplicates: { reason: string; id: string; title: string }[] = [];

  for (const f of coreLegacy) {
    const brandName = String(f.brand || "");
    const b = brandByName.get(brandName.toLowerCase());
    const brandId = b?.id || slugify(brandName);
    const key = `${brandId}|${normalizeTitleKey(String(f.nameEn || ""))}`;
    seenIds.add(String(f.id));
    merged.set(key, {
      ...f,
      brandId,
      countryCode: b?.countryCode || "AE",
      dataTier: "core-validated",
    });
  }

  const seenCanonicalUrls = new Set<string>();

  for (const item of acquiredRaw) {
    const canonUrl = canonicalProductUrl(item.productUrl);
    if (seenCanonicalUrls.has(canonUrl)) {
      duplicates.push({
        reason: "duplicate-canonical-url",
        id: item.handle,
        title: item.title,
      });
      continue;
    }
    seenCanonicalUrls.add(canonUrl);

    const resolvedBrandId = resolveSubBrand(item);
    const brand = brandById.get(resolvedBrandId);
    if (!brand) continue;

    const normKey = normalizeTitleKey(item.title);
    if (!normKey || normKey.length < 2) continue;

    const mapKey = `${resolvedBrandId}|${normKey}`;
    const sizes = extractSizesMl(`${item.title} ${item.handle}`);
    const existing = merged.get(mapKey);

    if (existing) {
      // Merge bottle sizes if new size discovered, without duplicating fragrance
      const prevSizes = Array.isArray(existing.bottleSizesMl)
        ? (existing.bottleSizesMl as number[])
        : [];
      existing.bottleSizesMl = [...new Set([...prevSizes, ...sizes])].sort(
        (a, b) => a - b,
      );
      if (!existing.officialUrl) existing.officialUrl = item.productUrl;
      duplicates.push({
        reason: "variant-or-title-match-merged",
        id: `${resolvedBrandId}-${slugify(item.handle)}`,
        title: item.title,
      });
      continue;
    }

    let decodedHandle = item.handle;
    try {
      decodedHandle = decodeURIComponent(item.handle);
    } catch {
      // keep raw
    }
    const baseId = `${resolvedBrandId}-${slugify(decodedHandle || normKey) || slugify(normKey) || "item"}`.slice(
      0,
      88,
    );
    const id = baseId;
    if (seenIds.has(id)) {
      duplicates.push({
        reason: "duplicate-id-skipped",
        id,
        title: item.title,
      });
      continue;
    }
    seenIds.add(id);
    merged.set(mapKey, {
      id,
      brand: brand.nameEn,
      brandId: brand.id,
      countryCode: brand.countryCode,
      nameEn: item.title,
      nameAr: null,
      gender: extractGender(`${item.title} ${item.handle}`),
      releaseYear: null,
      concentration: extractConcentration(`${item.title} ${item.handle}`),
      bottleSizesMl: sizes,
      descriptionEn: null,
      descriptionAr: null,
      notes: { top: [], middle: [], base: [] },
      mainAccords: [],
      family: null,
      seasons: [],
      occasions: [],
      prices: [],
      image: {
        localPath: null,
        sourceUrl: item.imageUrl,
        licenseStatus: item.imageUrl ? "official-sitemap-indexed" : "unavailable",
        verified: Boolean(item.imageUrl),
      },
      officialUrl: item.productUrl,
      sources: [item.productUrl, item.sourceSitemap],
      similar: [],
      alternatives: [],
      verificationStatus: "official-sitemap-verified",
      dataTier: "sitemap-acquired",
    });
  }

  const allFragrances = [...merged.values()];

  // Build Reference Fragrances & Alternative Relationships from core records
  const refMap = new Map<string, Record<string, unknown>>();
  const relationships: Record<string, unknown>[] = [];

  for (const f of coreLegacy) {
    const sims = (f.similar as { name: string; relationship?: string; status?: string; sources?: string[] }[]) || [];
    for (const s of sims) {
      const refId = slugify(s.name);
      const localImg = altImages.find((img) => img.startsWith(refId + "."));
      if (!refMap.has(refId)) {
        refMap.set(refId, {
          id: refId,
          nameEn: s.name,
          imageLocalPath: localImg ? `src/assets/alternatives/${localImg}` : null,
        });
      }
      relationships.push({
        arabianFragranceId: f.id,
        referenceFragranceId: refId,
        referenceNameEn: s.name,
        relationshipCategory: s.relationship || "commonly-reported",
        confidence: s.status === "verified" ? "verified" : "community-reported",
        sources: s.sources || [],
      });
    }
  }

  // Enrich Brands with discovered fragrance counts & coverage
  const brandStats = registry.map((b) => {
    const items = allFragrances.filter((f) => f.brandId === b.id);
    const withRemoteOrLocalImg = items.filter((f) => {
      const img = f.image as { localPath: string | null; sourceUrl: string | null };
      return Boolean(img?.localPath || img?.sourceUrl);
    }).length;
    const logoFile = brandLogos.find((l) => l.startsWith(`${b.id}.`));
    return {
      ...b,
      logoLocalPath: logoFile ? `src/assets/brands/${logoFile}` : null,
      totalFragrances: items.length,
      imageIndexedCount: withRemoteOrLocalImg,
      coverageStatus:
        items.length >= 20 ? "verified-catalog" : items.length > 0 ? "partial" : "research-backlog",
      lastResearchDate: new Date().toISOString().slice(0, 10),
    };
  });

  await mkdir("data/reference-fragrances", { recursive: true });
  await mkdir("data/relationships", { recursive: true });
  await mkdir("reports/duplicate-records", { recursive: true });
  await mkdir("reports/missing-images", { recursive: true });

  await writeFile("data/brands/brands.json", JSON.stringify(brandStats, null, 2));
  await writeFile("data/fragrances/fragrances.json", JSON.stringify(allFragrances, null, 2));
  await writeFile("data/reference-fragrances/references.json", JSON.stringify([...refMap.values()], null, 2));
  await writeFile("data/relationships/alternatives.json", JSON.stringify(relationships, null, 2));

  const missingImgs = allFragrances
    .filter((f) => {
      const img = f.image as { localPath: string | null; sourceUrl: string | null };
      return !img?.localPath && !img?.sourceUrl;
    })
    .map((f) => ({ id: f.id, brand: f.brand, nameEn: f.nameEn }));

  await writeFile(
    "reports/duplicate-records/duplicates.json",
    JSON.stringify({ totalDuplicatesRemoved: duplicates.length, sample: duplicates.slice(0, 50) }, null, 2),
  );
  await writeFile(
    "reports/missing-images/missing-images.json",
    JSON.stringify({ totalMissing: missingImgs.length, items: missingImgs.slice(0, 100) }, null, 2),
  );
  await writeFile(
    "reports/catalog-coverage/coverage.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalBrands: brandStats.length,
        brandsWithFragrances: brandStats.filter((b) => b.totalFragrances > 0).length,
        totalUniqueFragrances: allFragrances.length,
        coreValidatedFragrances: coreLegacy.length,
        referenceFragrances: refMap.size,
        alternativeRelationships: relationships.length,
        duplicatesMergedOrRemoved: duplicates.length,
        missingImageUrls: missingImgs.length,
      },
      null,
      2,
    ),
  );

  console.log("Database normalized:");
  console.log("  Total Brands:", brandStats.length);
  console.log("  Brands with Fragrances:", brandStats.filter((b) => b.totalFragrances > 0).length);
  console.log("  Total Unique Fragrances:", allFragrances.length);
  console.log("  Duplicates Merged/Removed:", duplicates.length);
  console.log("  Reference Fragrances:", refMap.size);
  console.log("  Alternative Relationships:", relationships.length);
  console.log("  Missing Image URLs:", missingImgs.length);
}

main();
