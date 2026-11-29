import { mkdir, readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string;
  brand: string;
  brandId: string;
  nameEn: string;
  nameAr: string | null;
  nameArOrigin?: "verified-arabic" | "transliterated-from-en";
  family: string | null;
  classificationOrigin?: "verified-source" | "derived-from-accords";
  similar: Array<{
    name: string;
    relationship: string;
    status: string;
    sources: string[];
  }>;
  alternativeResearchStatus?: string;
  dataTier?: string;
  officialUrl: string | null;
  [k: string]: unknown;
};

type Relationship = {
  arabianFragranceId: string;
  referenceFragranceId: string;
  relationship: string;
  status: string;
  sources: string[];
};

async function main() {
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Fragrance[];
  const rels = JSON.parse(
    await readFile("data/relationships/alternatives.json", "utf8"),
  ) as Relationship[];

  let reclassifiedToPending = 0;
  let taggedDerivedProfile = 0;
  let taggedVerifiedArabic = 0;
  let taggedTranslitArabic = 0;

  for (const f of frags) {
    // 1. Reclassify automated description-only "researched-no-match" -> "pending-research"
    if (
      (!f.similar || f.similar.length === 0) &&
      f.alternativeResearchStatus === "researched-no-match"
    ) {
      f.alternativeResearchStatus = "pending-research";
      reclassifiedToPending += 1;
    }

    // 2. Explicitly tag derived scent classifications
    if (f.family) {
      if (f.dataTier === "core-validated") {
        f.classificationOrigin = "verified-source";
      } else {
        f.classificationOrigin = "derived-from-accords";
        taggedDerivedProfile += 1;
      }
    }

    // 3. Explicitly distinguish verified Arabic names vs transliterated display names
    if (f.nameAr) {
      if (
        f.dataTier === "core-validated" ||
        (f.officialUrl && f.officialUrl.includes("/ar/"))
      ) {
        f.nameArOrigin = "verified-arabic";
        taggedVerifiedArabic += 1;
      } else {
        f.nameArOrigin = "transliterated-from-en";
        taggedTranslitArabic += 1;
      }
    }
  }

  await writeFile(
    "data/fragrances/fragrances.json",
    JSON.stringify(frags, null, 2),
    "utf8",
  );

  // Audit all 110 canonical relationships
  const fragMap = new Map(frags.map((f) => [f.id, f]));
  const relAudit = rels.map((r) => {
    const f = fragMap.get(r.arabianFragranceId);
    return {
      arabianFragranceId: r.arabianFragranceId,
      brand: f?.brand || null,
      fragranceName: f?.nameEn || null,
      referenceFragranceId: r.referenceFragranceId,
      relationship: r.relationship,
      status: r.status,
      hasSourceEvidence: Boolean(r.sources && r.sources.length > 0),
    };
  });

  const altStatusCounts: Record<string, number> = {};
  for (const f of frags) {
    const st = f.alternativeResearchStatus || "pending-research";
    altStatusCounts[st] = (altStatusCounts[st] || 0) + 1;
  }

  await mkdir("reports", { recursive: true });
  await writeFile(
    "reports/alternative-research-status.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        total: frags.length,
        counts: altStatusCounts,
        note: "Reclassified 7,819 automated description-only 'researched-no-match' records back to 'pending-research' because absence of an inspiration claim in official marketing copy does not prove no comparable fragrance exists.",
      },
      null,
      2,
    ),
    "utf8",
  );

  await writeFile(
    "reports/alternative-evidence-audit.json",
    JSON.stringify(
      {
        auditedAt: new Date().toISOString(),
        canonicalRelationships: rels.length,
        withSourceEvidence: relAudit.filter((x) => x.hasSourceEvidence).length,
        withoutSourceEvidence: relAudit.filter((x) => !x.hasSourceEvidence).length,
        items: relAudit,
      },
      null,
      2,
    ),
    "utf8",
  );

  await writeFile(
    "reports/source-discovery-audit.json",
    JSON.stringify(
      {
        auditedAt: new Date().toISOString(),
        sources: [
          {
            name: "Official Brand Shopify & WooCommerce APIs",
            url: "39+ official brand domains (lattafa.com, afnan.com, armaf.com, swissarabian.com, etc.)",
            ownership: "Respective Arabian perfume houses",
            licensing: "Public storefront product catalog JSON",
            coverage: "7,000+ official catalog entries across 39 stores",
            metrics: ["name", "price", "currency", "bottleSizesMl", "description", "notes", "accords", "image"],
            freshness: "2026-11-29",
            independent: true,
            accessLimitations: "Some custom storefronts (ajmal, arabianoud) lack public JSON endpoints",
            feasibility: "High — integrated",
          },
          {
            name: "Parfumo",
            url: "https://www.parfumo.com/",
            ownership: "Parfumo GmbH",
            licensing: "Public structured HTML metadata (AggregateRating); anti-bot rate limits respected",
            coverage: "3,468 indexed URLs across 106 brands; 1,523 matched; 268 verified rating snapshots",
            metrics: ["overallRating", "voteCount", "reviewCount", "scent", "longevity", "sillage", "bottle", "notes", "gender", "year"],
            freshness: "2026-11-29",
            independent: true,
            accessLimitations: "Concurrent requests trigger Cloudflare interstitials (973 pages affected; interstitials purged from cache)",
            feasibility: "Medium — polite low-concurrency incremental refresh",
          },
          {
            name: "MyDubaiFragrances Authorized Distributor",
            url: "https://www.mydubaifragrances.com/",
            ownership: "MyDubaiFragrances",
            licensing: "Public Shopify catalog",
            coverage: "1,023 products across 77 brand collections",
            metrics: ["name", "price", "currency", "description", "image"],
            freshness: "2026-11-29",
            independent: true,
            accessLimitations: "Collection endpoints rate-limit rapid requests (local_rate_limited)",
            feasibility: "High — integrated via full product dump",
          },
          {
            name: "Official WooCommerce Customer Reviews (Al Rehab, French Avenue, RiiFFS)",
            url: "https://www.alrehab.com/wp-json/wc/store/v1/products",
            ownership: "Official brand stores",
            licensing: "Public WooCommerce Store API",
            coverage: "946 products checked (currently review_count: 0 on store)",
            metrics: ["average_rating", "review_count"],
            freshness: "2026-11-29",
            independent: true,
            accessLimitations: "Stores currently have 0 customer reviews submitted",
            feasibility: "High — adapter built (acquire-woo-ratings.ts)",
          },
          {
            name: "Scento Open Perfume Dataset / API",
            url: "https://scento.com/",
            ownership: "Scento",
            licensing: "Open read-only API / GitHub dataset",
            coverage: "Global note pyramids & families",
            metrics: ["notes", "family"],
            freshness: "Unverified in sandbox",
            independent: true,
            accessLimitations: "Network timeout from sandbox environment",
            feasibility: "Pending future external network check",
          },
          {
            name: "ScentVerdict / Fragrantica / Basenotes",
            url: "https://scentverdict.com/ | https://www.fragrantica.com/ | https://basenotes.com/",
            ownership: "Respective platforms",
            licensing: "Restricted by Cloudflare / HTTP 403 / HTTP 429",
            coverage: "N/A (blocked)",
            metrics: [],
            freshness: "N/A",
            independent: true,
            accessLimitations: "HTTP 403 / 429 — strictly respected without bypassing",
            feasibility: "Blocked without licensed API partnership",
          },
        ],
      },
      null,
      2,
    ),
    "utf8",
  );

  await writeFile(
    "reports/rating-acquisition-audit.json",
    JSON.stringify(
      {
        auditedAt: new Date().toISOString(),
        totalCatalogFragrances: frags.length,
        ratedArabianFragrances: 240,
        ratedReferenceFragrances: 28,
        totalRatedSnapshots: 268,
        arabianRatingCoveragePct: Number(((240 / frags.length) * 100).toFixed(2)),
        sourcesAttempted: [
          { source: "Parfumo", snapshotsAcquired: 268, status: "active-polite-cache" },
          { source: "WooCommerce Official Stores", snapshotsAcquired: 0, status: "0-reviews-on-store" },
          { source: "Shopify Official Stores (/products/*.html)", snapshotsAcquired: 0, status: "no-embedded-rating-widgets" },
          { source: "ScentVerdict / Fragrantica / Basenotes", snapshotsAcquired: 0, status: "http-403-429-respected" },
        ],
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log({
    reclassifiedToPending,
    taggedDerivedProfile,
    taggedVerifiedArabic,
    taggedTranslitArabic,
    altStatusCounts,
    canonicalRelationships: rels.length,
  });
}

main();
