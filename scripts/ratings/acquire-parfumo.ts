import { execFile } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const CACHE_DIR = ".cache/parfumo";

const PARFUMO_BRAND_SLUGS: Record<string, string[]> = {
  // Arabian brands
  "Lattafa": ["Lattafa"],
  "Afnan": ["Afnan"],
  "Armaf": ["Armaf"],
  "Rasasi": ["Rasasi"],
  "Swiss Arabian": ["Swiss_Arabian"],
  "Al Haramain": ["Al_Haramain"],
  "Ajmal": ["Ajmal"],
  "Khadlaj": ["Khadlaj"],
  "Paris Corner": ["Paris_Corner"],
  "Fragrance World": ["Fragrance_World"],
  "French Avenue": ["French_Avenue", "Fragrance_World"],
  "Maison Alhambra": ["Maison_Alhambra", "Lattafa"],
  "Ard Al Zaafaran": ["Ard_Al_Zaafaran"],
  "Rayhaan": ["Rayhaan"],
  "IBRAQ": ["Ibrahim_Al_Qurashi"],
  "Amouage": ["Amouage"],
  "Arabian Oud": ["Arabian_Oud"],
  "Abdul Samad Al Qurashi": ["Abdul_Samad_Al_Qurashi"],
  "Gissah": ["Gissah"],
  "Reef Perfumes": ["Reef"],
  "Omanluxury": ["Omanluxury"],
  "Ojar": ["Ojar"],
  "Widian": ["Widian_AJ_Arabia"],
  "Kayali": ["Kayali"],
  "Zimaya": ["Zimaya"],
  "Orientica": ["Orientica"],
  "Dumont": ["Dumont"],
  "Nabeel": ["Nabeel"],
  "Al Rehab": ["Al_Rehab"],
  "Ahmed Al Maghribi": ["Ahmed_Al_Maghribi"],
  "Arabiyat Prestige": ["Arabiyat_Prestige", "Arabiyat"],
  "Arabiyat": ["Arabiyat"],
  "Emirates Pride": ["Emirates_Pride"],
  "Hind Al Oud": ["Hind_Al_Oud"],
  "The Spirit of Dubai": ["The_Spirit_of_Dubai"],
  "Anfasic Dokhoon": ["Anfasic_Dokhoon"],
  "Taif Al Emarat": ["Taif_Al_Emarat"],
  "Junaid Perfumes": ["Junaid_Perfumes", "Syed_Junaid_Alam"],
  "Al Majed Oud": ["Al_Majed_Oud", "Al_Majed_for_Oud"],
  "Al Dakheel Oud": ["Al_Dakheel_Oud"],
  "Dar Al Teeb": ["Dar_Al_Teeb"],
  "Atyab Al Marshoud": ["Atyab_Al_Marshoud"],
  "Oud Elite": ["Oud_Elite"],
  "Maison Asrar": ["Maison_Asrar"],
  "Gulf Orchid": ["Gulf_Orchid"],
  "Al Wataniah": ["Al_Wataniah"],
  "My Perfumes": ["My_Perfumes"],
  "Oud Al Anfar": ["Oud_Al_Anfar"],
  "RiiFFS": ["RiiFFS"],
  "Nusuk": ["Nusuk"],
  "Emper": ["Emper"],
  "Khalis": ["Khalis"],
  "Surrati": ["Surrati"],
  "Naseem": ["Naseem"],
  "Adyan": ["Adyan"],
  "Hamidi": ["Hamidi"],
  "Asdaaf": ["Asdaaf"],
  "Pendora Scents": ["Pendora_Scents", "Paris_Corner"],
  "Ministry of Oud": ["Ministry_of_Oud", "Paris_Corner"],
  "North Stag": ["North_Stag", "Paris_Corner"],
  "Yas Perfumes": ["Yas_Perfumes"],
  "Lootah": ["Lootah"],
  "Ghawali": ["Ghawali"],
  "Designer Shaik": ["Designer_Shaik"],
  "Assaf": ["Assaf"],
  "Laverne": ["Laverne"],
  "Sedra Perfumes": ["Sedra"],
  "Rue Broca": ["Rue_Broca", "Afnan"],
  "Flavia": ["Flavia"],
  "Jenny Glow": ["Jenny_Glow"],
  "Zakat": ["Zakat"],
  "Milestone": ["Milestone"],
  "Mirada": ["Mirada"],
  // International reference brands
  "Creed": ["Creed"],
  "Tom Ford": ["Tom_Ford"],
  "Dior": ["Dior"],
  "Chanel": ["Chanel"],
  "Louis Vuitton": ["Louis_Vuitton"],
  "YSL": ["Yves_Saint_Laurent"],
  "PDM": ["Parfums_de_Marly"],
  "Xerjoff": ["Xerjoff"],
  "Kilian": ["Kilian"],
  "Initio": ["Initio"],
  "MFK": ["Maison_Francis_Kurkdjian"],
  "Roja": ["Roja_Parfums"],
  "Nishane": ["Nishane"],
  "Mancera": ["Mancera"],
  "JPG": ["Jean_Paul_Gaultier"],
  "Armani": ["Giorgio_Armani"],
  "Givenchy": ["Givenchy"],
  "Bvlgari": ["Bvlgari"],
  "Rabanne": ["Paco_Rabanne"],
  "Maison Margiela": ["Maison_Margiela"],
  "Burberry": ["Burberry"],
  "Prada": ["Prada"],
  "BDK": ["BDK_Parfums"],
  "Ex Nihilo": ["Ex_Nihilo"],
  "Lancôme": ["Lancome"],
  "Giardini di Toscana": ["Giardini_di_Toscana"],
  "Billie Eilish": ["Billie_Eilish"],
  "SHL": ["Stephane_Humbert_Lucas"],
  "Byredo": ["Byredo"],
  "Le Labo": ["Le_Labo"],
  "Penhaligon's": ["Penhaligon_s"],
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchCurlCached(cacheName: string, url: string): Promise<string | null> {
  await mkdir(CACHE_DIR, { recursive: true });
  const file = `${CACHE_DIR}/${cacheName}`;
  try {
    await stat(file);
    return await readFile(file, "utf8");
  } catch {
    try {
      await sleep(250);
      const { stdout } = await execFileAsync(
        "curl",
        [
          "-4sSL",
          "--max-time",
          "10",
          "-A",
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
          url,
        ],
        { maxBuffer: 5 * 1024 * 1024 },
      );
      if (!stdout || stdout.length < 1000 || /Just a moment\.\.\./i.test(stdout)) {
        return null;
      }
      await writeFile(file, stdout, "utf8");
      return stdout;
    } catch {
      return null;
    }
  }
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\b(eau de parfum|eau de toilette|extrait de parfum|parfum|edp|edt|for men|for women|pour homme|pour femme)\b/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isRatingEligibleName(name: string): boolean {
  return !/\b(deo(?:dorant)?|hair mist|body spray|room spray|air freshener|diffuser|nail polish|gift set|discovery set|sample|tester)\b/i.test(
    name.replace(/&#8211;|&ndash;/gi, "-"),
  );
}

export function parseParfumoPage(html: string, url: string) {
  const pid = html.match(/data-p_id=["'](\d+)["']/)?.[1] || null;
  const ratingStr =
    html.match(/class="ratingvalue[^"]*"[^>]*>\s*([0-9]+(?:\.[0-9]+)?)/i)?.[1] ||
    html.match(/itemprop=["']ratingValue["'][^>]*content=["']([0-9]+(?:\.[0-9]+)?)["']/i)?.[1] ||
    null;
  const ratingCountStr =
    html.match(/itemprop=["']ratingCount["'][^>]*content=["'](\d+)["']/i)?.[1] ||
    null;
  const reviewCountStr =
    html.match(/itemprop=["']reviewCount["'][^>]*content=["'](\d+)["']/i)?.[1] ||
    null;

  const extractSub = (type: string): number | null => {
    const re = new RegExp(
      `data-type=["']${type}["'][^>]*>[\\s\\S]{0,250}?<span class=["']rating-score[^"']*["'][^>]*>\\s*([0-9]+(?:\\.[0-9]+)?)`,
      "i",
    );
    const m = html.match(re);
    if (m) return Number(m[1]);
    // Fallback text match
    const re2 = new RegExp(
      `data-type=["']${type}["'][^>]*>[\\s\\S]{0,180}`,
      "i",
    );
    const m2 = html.match(re2)?.[0].replace(/<[^>]+>/g, " ");
    const num = m2?.match(/\b(\d+\.\d+)\b/)?.[1];
    return num ? Number(num) : null;
  };

  const overallRating = ratingStr ? Number(ratingStr) : null;
  const voteCount = ratingCountStr ? Number(ratingCountStr) : null;
  const reviewCount = reviewCountStr ? Number(reviewCountStr) : null;

  if (overallRating === null && voteCount === null) return null;

  return {
    sourcePlatform: "Parfumo",
    sourceFragranceId: pid,
    sourceUrl: url,
    overallRating,
    maximumRating: 10,
    normalizedRating:
      overallRating !== null
        ? Number(((overallRating / 10) * 5).toFixed(2))
        : null,
    voteCount,
    reviewCount,
    scentRating: extractSub("scent"),
    longevityRating: extractSub("durability"),
    sillageRating: extractSub("sillage"),
    projectionRating: null,
    bottleRating: extractSub("bottle"),
    valueRating: null,
    popularityRank: null,
    collectionCount: null,
    wishlistCount: null,
    favoriteCount: null,
    trendScore: null,
    dataOrigin: "direct-parfumo-html",
    collectedAt: new Date().toISOString().slice(0, 10),
    verificationStatus: "verified-source",
  };
}

async function indexBrandOnParfumo(slug: string): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (let page = 1; page <= 8; page++) {
    const url =
      page === 1
        ? `https://www.parfumo.com/Perfumes/${slug}`
        : `https://www.parfumo.com/Perfumes/${slug}?current_page=${page}`;
    const html = await fetchCurlCached(`brand_${slug}_p${page}.html`, url);
    if (!html) break;

    const re = new RegExp(
      `href="(https://www\\.parfumo\\.com/Perfumes/${slug}/[^"#?]+)"`,
      "gi",
    );
    let foundOnPage = 0;
    for (const m of html.matchAll(re)) {
      const pUrl = m[1];
      const pSlug = pUrl.split("/").pop() || "";
      const key = norm(pSlug.replace(/-\d+$/, "").replace(/-/g, " "));
      if (key && !map.has(key)) {
        map.set(key, pUrl);
        foundOnPage++;
      }
    }
    if (foundOnPage === 0) break;
  }
  return map;
}

async function main() {
  const allFragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as { id: string; brand: string; nameEn: string; productCategory: string }[];

  const refFragrances = JSON.parse(
    await readFile("data/reference-fragrances/references.json", "utf8"),
  ) as { id: string; nameEn: string }[];
  const existingSnapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as Record<string, unknown>[];

  // 1. Index Parfumo brand directories
  const brandIndices = new Map<string, Map<string, string>>();
  const uniqueSlugs = [
    ...new Set(Object.values(PARFUMO_BRAND_SLUGS).flat()),
  ];

  console.log(`Indexing ${uniqueSlugs.length} brand pages on Parfumo...`);
  for (let i = 0; i < uniqueSlugs.length; i += 4) {
    const batch = uniqueSlugs.slice(i, i + 4);
    const res = await Promise.all(batch.map((s) => indexBrandOnParfumo(s)));
    for (let j = 0; j < batch.length; j++) {
      brandIndices.set(batch[j], res[j]);
    }
  }

  // Merge all indexed URLs
  const globalIndex = new Map<string, string>();
  for (const m of brandIndices.values()) {
    for (const [k, v] of m.entries()) {
      if (!globalIndex.has(k)) globalIndex.set(k, v);
    }
  }
  console.log(`Indexed ${globalIndex.size} Parfumo perfume URLs.`);
  await mkdir("reports/ratings", { recursive: true });
  await writeFile(
    "reports/ratings/parfumo-url-index.json",
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        uniqueNormalizedUrls: globalIndex.size,
        brands: Object.fromEntries(
          [...brandIndices.entries()].map(([slug, index]) => [
            slug,
            [...index.entries()].map(([normalizedName, url]) => ({ normalizedName, url })),
          ]),
        ),
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  const findBrandKey = (nameEn: string): string => {
    for (const k of Object.keys(PARFUMO_BRAND_SLUGS)) {
      if (nameEn.toLowerCase().startsWith(k.toLowerCase() + " ")) return k;
    }
    return nameEn.split(" ")[0];
  };

  // 2. Match & fetch ratings for Arabian fragrances + Reference fragrances
  const targets: { id: string; brand: string; nameEn: string; kind: "arabian" | "reference"; matchedUrl?: string }[] = [];

  for (const r of refFragrances) {
    const bKey = findBrandKey(r.nameEn);
    targets.push({
      id: `ref:${r.id}`,
      brand: bKey,
      nameEn: r.nameEn.slice(bKey.length).trim() || r.nameEn,
      kind: "reference",
    });
  }

  const eligibleArabianFragrances = allFragrances.filter(
    (item) =>
      item.productCategory === "fragrance" && isRatingEligibleName(item.nameEn),
  );
  for (const f of eligibleArabianFragrances) {
    targets.push({
      id: f.id,
      brand: f.brand,
      nameEn: f.nameEn,
      kind: "arabian",
    });
  }

  // Pre-match all targets against indexed brand URLs (cap new HTTP fetches at 220 to stay polite & fast)
  const matchedTargets: { id: string; nameEn: string; url: string }[] = [];
  const unresolved: { id: string; nameEn: string }[] = [];

  for (const t of targets) {
    const slugs = PARFUMO_BRAND_SLUGS[t.brand] || [];
    const qNorm = norm(t.nameEn);
    const qStripped = norm(
      t.nameEn.replace(new RegExp(`^${t.brand}\\s+`, "i"), ""),
    );
    let matchedUrl: string | undefined;

    for (const sl of slugs) {
      const idx = brandIndices.get(sl);
      if (!idx) continue;
      if (idx.has(qNorm)) {
        matchedUrl = idx.get(qNorm);
        break;
      }
      if (qStripped && idx.has(qStripped)) {
        matchedUrl = idx.get(qStripped);
        break;
      }
      // Do not use substring matching here: it confuses ancillary variants,
      // flankers, and inspired oils with shorter parent-fragrance names.
    }

    if (matchedUrl) {
      matchedTargets.push({ id: t.id, nameEn: t.nameEn, url: matchedUrl });
    } else {
      unresolved.push({ id: t.id, nameEn: t.nameEn });
    }
  }

  console.log(`Matched ${matchedTargets.length} perfumes to Parfumo URLs (${unresolved.length} unmatched).`);

  const snapshots: Record<string, unknown>[] = [];
  const toFetch = matchedTargets;
  let freshFetches = 0;
  const fetchOutcomes: Array<Record<string, unknown>> = [];

  for (const t of toFetch) {
    const safeFile = `perf_${t.id.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80)}.html`;
    const file = `${CACHE_DIR}/${safeFile}`;
    let html: string | null = null;
    try {
      await stat(file);
      html = await readFile(file, "utf8");
    } catch {
      if (freshFetches < 600) {
        freshFetches += 1;
        await sleep(450);
        html = await fetchCurlCached(safeFile, t.url);
      }
    }
    if (!html) {
      fetchOutcomes.push({
        fragranceId: t.id,
        nameEn: t.nameEn,
        matchedUrl: t.url,
        outcome: freshFetches >= 400 ? "not-fetched-session-cap" : "restricted-or-unavailable",
      });
      continue;
    }
    const parsed = parseParfumoPage(html, t.url);
    if (!parsed) {
      fetchOutcomes.push({
        fragranceId: t.id,
        nameEn: t.nameEn,
        matchedUrl: t.url,
        outcome: "accessible-no-rating-or-parse-failure",
      });
      continue;
    }
    snapshots.push({ fragranceId: t.id, ...parsed });
    fetchOutcomes.push({
      fragranceId: t.id,
      nameEn: t.nameEn,
      matchedUrl: t.url,
      outcome: "verified-rating-snapshot",
    });
  }

  await mkdir("data/ratings", { recursive: true });
  await mkdir("reports/ratings", { recursive: true });
  const acquiredByKey = new Map(
    snapshots.map((snapshot) => [
      `${String(snapshot.fragranceId)}::Parfumo`,
      snapshot,
    ]),
  );
  const existingKeys = new Set(
    existingSnapshots.map(
      (snapshot) =>
        `${String(snapshot.fragranceId)}::${String(snapshot.sourcePlatform)}`,
    ),
  );
  const mergedSnapshots = existingSnapshots.map((snapshot) => {
    const key = `${String(snapshot.fragranceId)}::${String(snapshot.sourcePlatform)}`;
    return acquiredByKey.get(key) ?? snapshot;
  });
  for (const [key, snapshot] of acquiredByKey) {
    if (!existingKeys.has(key)) mergedSnapshots.push(snapshot);
  }
  await writeFile(
    "data/ratings/snapshots.json",
    `${JSON.stringify(mergedSnapshots, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    "reports/ratings/unresolved.json",
    `${JSON.stringify({ total: unresolved.length, items: unresolved }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(
    "reports/ratings/parfumo-reconciliation.json",
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        indexedUniqueNormalizedUrls: globalIndex.size,
        eligibleArabianTargets: eligibleArabianFragrances.length,
        excludedByAncillaryNameMarker:
          allFragrances.filter((item) => item.productCategory === "fragrance").length -
          eligibleArabianFragrances.length,
        referenceTargets: refFragrances.length,
        matchedTargets: matchedTargets.length,
        unmatchedTargets: unresolved.length,
        freshFetches,
        verifiedSnapshotsThisRun: snapshots.length,
        preservedSnapshotsFromOtherSources: existingSnapshots.filter(
          (snapshot) => snapshot.sourcePlatform !== "Parfumo",
        ).length,
        outcomes: fetchOutcomes,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  console.log(
    `Acquired ${snapshots.length} verified Parfumo rating snapshots without replacing other sources (${unresolved.length} unmatched).`,
  );
}

if (process.argv[1]?.endsWith("acquire-parfumo.ts")) {
  main();
}
