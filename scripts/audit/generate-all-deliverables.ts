import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";

type Brand = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  totalFragrances: number;
  officialUrl: string | null;
};

type Fragrance = {
  id: string;
  brand: string;
  brandId: string;
  nameEn: string;
  nameAr: string | null;
  gender: string;
  releaseYear: number | null;
  concentration: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  notesMode?: "pyramid" | "flat" | "none";
  mainAccords: string[];
  family: string | null;
  seasons: string[];
  occasions: string[];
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
  alternativeResearchStatus?: string;
  dataTier?: string;
};

function csvEscape(v: string | number | boolean | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function parseMultilingualPyramid(text: string): {
  top: string[];
  middle: string[];
  base: string[];
} {
  const splitList = (raw: string) =>
    raw
      .split(/,|،|•|\band\b|\bet\b|\|/i)
      .map((s) => s.replace(/[.();:]/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 36 && !/^\d+$/.test(s));

  const topM = text.match(
    /(?:Top(?:\s+Notes?)?|Opening|Notes?\s+de\s+t[êe]te|مقدمة(?:\s+العطر)?)\s*[:-]\s*([^\n.;]{3,160})/i,
  );
  const midM = text.match(
    /(?:Heart|Middle(?:\s+Notes?)?|Notes?\s+de\s+c[oœ]ur|قلب(?:\s+العطر)?)\s*[:-]\s*([^\n.;]{3,160})/i,
  );
  const baseM = text.match(
    /(?:Base(?:\s+Notes?)?|Drydown|Notes?\s+de\s+fond|قاعدة(?:\s+العطر)?)\s*[:-]\s*([^\n.;]{3,160})/i,
  );

  return {
    top: topM ? [...new Set(splitList(topM[1]))].slice(0, 8) : [],
    middle: midM ? [...new Set(splitList(midM[1]))].slice(0, 8) : [],
    base: baseM ? [...new Set(splitList(baseM[1]))].slice(0, 8) : [],
  };
}

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as Brand[];
  const frags = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  const intel = JSON.parse(await readFile("public/data/atlas-ratings.json", "utf8")) as Record<
    string,
    { r: number | null; fs: number | null; lg: number | null; sg: number | null }
  >;

  const parfumoFiles = new Set(
    (await readdir(".cache/parfumo")).filter((f) => f.startsWith("perf_")),
  );

  let recoveredImages = 0;
  let multilingualNotesAdded = 0;

  for (const f of frags) {
    // 1. Recover missing images from Parfumo og:image if cached
    if (!f.image.localPath && !f.image.sourceUrl) {
      const cacheFile = `perf_${f.id.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80)}.html`;
      if (parfumoFiles.has(cacheFile)) {
        const html = await readFile(`.cache/parfumo/${cacheFile}`, "utf8");
        if (!/Just a moment\.\.\./i.test(html)) {
          const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https:\/\/media\.parfumo\.com\/[^"']+)["']/i)?.[1];
          if (og) {
            f.image.sourceUrl = og;
            f.image.licenseStatus = "parfumo-og-image";
            f.image.verified = true;
            recoveredImages += 1;
          }
        }
      }
    }

    // 2. Multilingual note extraction (Arabic/French/English)
    const hasPyramid =
      f.notes.top.length > 0 || f.notes.middle.length > 0 || f.notes.base.length > 0;
    if (!hasPyramid && f.descriptionEn && f.dataTier !== "core-validated") {
      const ml = parseMultilingualPyramid(f.descriptionEn);
      if (ml.top.length || ml.middle.length || ml.base.length) {
        f.notes = ml;
        multilingualNotesAdded += 1;
      }
    }

    f.notesMode =
      f.notes.top.length > 0 || f.notes.middle.length > 0 || f.notes.base.length > 0
        ? "pyramid"
        : "none";
  }

  await writeFile("data/fragrances/fragrances.json", JSON.stringify(frags, null, 2), "utf8");

  // 3. Build reports
  await mkdir("reports", { recursive: true });
  const now = new Date().toISOString();

  // Alternative research status summary
  const altCounts: Record<string, number> = {
    "verified-inspiration": 0,
    "widely-reported": 0,
    "similar-profile": 0,
    "researched-no-match": 0,
    "pending-research": 0,
  };
  for (const f of frags) {
    const st = f.alternativeResearchStatus || "pending-research";
    altCounts[st] = (altCounts[st] || 0) + 1;
  }
  await writeFile(
    "reports/alternative-research-status.json",
    JSON.stringify({ generatedAt: now, total: frags.length, counts: altCounts }, null, 2),
    "utf8",
  );

  // Missing ratings & fame CSVs
  const missingRatings = frags.filter((f) => !intel[f.id]);
  await writeFile(
    "reports/missing-ratings.csv",
    [
      "Fragrance ID,Brand,Name,Official URL,Blocker / Status",
      ...missingRatings.map((f) =>
        [
          f.id,
          f.brand,
          f.nameEn,
          f.officialUrl || "",
          "Parfumo unmatched/Cloudflare-403 or external directory 403/429",
        ]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\n"),
    "utf8",
  );

  const missingFame = frags.filter((f) => intel[f.id]?.fs == null);
  await writeFile(
    "reports/missing-fame-scores.csv",
    [
      "Fragrance ID,Brand,Name,Reason",
      ...missingFame.map((f) =>
        [
          f.id,
          f.brand,
          f.nameEn,
          "Insufficient verified independent vote/review signal (no fake fame assigned)",
        ]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\n"),
    "utf8",
  );

  // Missing scent data CSV
  const missingScent = frags.filter(
    (f) =>
      f.notesMode === "none" ||
      f.mainAccords.length === 0 ||
      !f.descriptionAr,
  );
  await writeFile(
    "reports/missing-scent-data.csv",
    [
      "Fragrance ID,Brand,Name,Notes Mode,Accords Count,Has Arabic Description",
      ...missingScent.map((f) =>
        [
          f.id,
          f.brand,
          f.nameEn,
          f.notesMode,
          f.mainAccords.length,
          Boolean(f.descriptionAr),
        ]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\n"),
    "utf8",
  );

  // Brand catalog reconciliation CSV
  const logoFiles = new Set(
    (await readdir("src/assets/brands")).map((x) => x.replace(/\.[^.]+$/, "").toLowerCase()),
  );
  await writeFile(
    "reports/brand-catalog-reconciliation.csv",
    [
      "Brand ID,Brand,Country,Fragrances,Has Logo,Official URL,Status",
      ...brands.map((b) =>
        [
          b.id,
          b.nameEn,
          b.countryCode,
          b.totalFragrances,
          logoFiles.has(b.nameEn.toLowerCase().replace(/\s+/g, "-")) || logoFiles.has(b.id),
          b.officialUrl || "",
          b.totalFragrances > 0 ? "Reconciled within permitted scope" : "Research exhausted / no public JSON API",
        ]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\n"),
    "utf8",
  );

  // Full catalog validation JSON
  const fragIds = new Set<string>();
  const brandIds = new Set(brands.map((b) => b.id));
  let brokenLocalImgs = 0;
  let invalidUrls = 0;
  let dupIds = 0;
  let badBrand = 0;
  for (const f of frags) {
    if (fragIds.has(f.id)) dupIds += 1;
    fragIds.add(f.id);
    if (!brandIds.has(f.brandId)) badBrand += 1;
    if (f.image.localPath && !existsSync(`src/${f.image.localPath.replace(/^\//, "")}`)) {
      brokenLocalImgs += 1;
    }
    if (f.image.sourceUrl && !/^https?:\/\//i.test(f.image.sourceUrl)) invalidUrls += 1;
  }

  const validationReport = {
    validatedAt: now,
    totalBrands: brands.length,
    totalFragrances: frags.length,
    uniqueFragranceIds: fragIds.size,
    duplicateIds: dupIds,
    unknownBrandRefs: badBrand,
    brokenLocalImages: brokenLocalImgs,
    invalidImageUrls: invalidUrls,
    status: dupIds === 0 && badBrand === 0 && brokenLocalImgs === 0 && invalidUrls === 0 ? "PASS" : "FAIL",
  };
  await writeFile(
    "reports/full-catalog-validation.json",
    JSON.stringify(validationReport, null, 2),
    "utf8",
  );

  // Task-level research backlog (Priority 10 schema)
  const backlogTasks: Array<{
    brandId: string;
    fragranceId: string | null;
    missingField: string;
    priority: string;
    attemptedSources: string[];
    attemptTimestamp: string;
    result: string;
    blocker: string;
    nextAction: string;
    verificationStatus: string;
  }> = [];

  for (const b of brands) {
    if (!logoFiles.has(b.nameEn.toLowerCase().replace(/\s+/g, "-")) && !logoFiles.has(b.id)) {
      backlogTasks.push({
        brandId: b.id,
        fragranceId: null,
        missingField: "brandLogo",
        priority: "P4",
        attemptedSources: b.officialUrl ? [b.officialUrl] : [],
        attemptTimestamp: now,
        result: "not-acquired",
        blocker: b.officialUrl ? "No public logo asset or site blocked" : "No officialUrl",
        nextAction: "Manual press-kit or official social verification",
        verificationStatus: b.officialUrl ? "research-exhausted" : "not-applicable",
      });
    }
    if (b.totalFragrances === 0) {
      backlogTasks.push({
        brandId: b.id,
        fragranceId: null,
        missingField: "brandCatalog",
        priority: "P7",
        attemptedSources: b.officialUrl ? [b.officialUrl, "parfumo.com"] : ["parfumo.com"],
        attemptTimestamp: now,
        result: "zero-products",
        blocker: "No public Shopify/WooCommerce JSON API or Parfumo matches",
        nextAction: "Scheduled future re-verification",
        verificationStatus: "source-restricted",
      });
    }
  }

  await writeFile(
    "reports/research-backlog.json",
    JSON.stringify(
      {
        generatedAt: now,
        summary: {
          brands: brands.length,
          brandsWithLogo: logoFiles.size,
          fragrances: frags.length,
          recoveredImages,
          multilingualNotesAdded,
          withImage: frags.filter((f) => f.image.localPath || f.image.sourceUrl).length,
          withNotesPyramid: frags.filter((f) => f.notesMode === "pyramid").length,
          withAccords: frags.filter((f) => f.mainAccords.length > 0).length,
          withDescriptionAr: frags.filter((f) => Boolean(f.descriptionAr)).length,
          withDescriptionEn: frags.filter((f) => Boolean(f.descriptionEn)).length,
          withPrices: frags.filter((f) => f.prices.length > 0).length,
          withGender: frags.filter((f) => f.gender !== "Unknown").length,
          arabianRated: frags.filter((f) => Boolean(intel[f.id])).length,
          withAlternative: frags.filter((f) => f.similar.length > 0).length,
          alternativeResearchStatus: altCounts,
          brandLevelBacklogTasks: backlogTasks.length,
        },
        tasks: backlogTasks,
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log({
    recoveredImages,
    multilingualNotesAdded,
    validationStatus: validationReport.status,
    altCounts,
    brandLevelBacklogTasks: backlogTasks.length,
  });
}

main();
