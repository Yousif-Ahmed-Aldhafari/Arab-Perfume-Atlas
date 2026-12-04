import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

async function fetchWooPage(host: string, page: number) {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      [
        "-4",
        "-sL",
        "-m",
        "15",
        "-A",
        "Mozilla/5.0",
        `https://${host}/wp-json/wc/store/v1/products?per_page=50&page=${page}`,
      ],
      { maxBuffer: 15 * 1024 * 1024 },
    );
    const t = stdout.trim();
    if (!t.startsWith("[")) return null;
    return JSON.parse(t) as Record<string, unknown>[];
  } catch {
    return null;
  }
}

async function main() {
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as { id: string; brandId: string; nameEn: string; officialUrl: string | null }[];
  const snapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as Record<string, unknown>[];

  const existingKeys = new Set(
    snapshots.map((s) => `${s.fragranceId}::${s.sourcePlatform}`),
  );
  const fragByHostSlug = new Map<string, string>();
  const fragByBrandNorm = new Map<string, string>();
  for (const f of frags) {
    if (f.officialUrl) {
      try {
        const u = new URL(f.officialUrl);
        const segs = u.pathname.split("/").filter(Boolean);
        const slug = (segs[segs.length - 1] || "").toLowerCase();
        if (slug) fragByHostSlug.set(`${u.hostname}::${slug}`, f.id);
      } catch {
        // ignore
      }
    }
    fragByBrandNorm.set(`${f.brandId}::${norm(f.nameEn)}`, f.id);
  }

  const wooHosts: Array<{ host: string; brandId: string; platform: string }> = [
    { host: "www.alrehab.com", brandId: "al-rehab", platform: "Al Rehab Official Store" },
    { host: "frenchavenue.fr", brandId: "french-avenue", platform: "French Avenue Official Store" },
    { host: "www.riiffsperfumes.com", brandId: "riiffs", platform: "RiiFFS Official Store" },
  ];

  const today = new Date().toISOString().slice(0, 10);
  let added = 0;
  const hostAudit: Array<Record<string, unknown>> = [];

  for (const w of wooHosts) {
    let pagesFetched = 0;
    let productsObserved = 0;
    let ratedProductsObserved = 0;
    let matchedRatedProducts = 0;
    const unmatchedRatedProducts: Array<Record<string, unknown>> = [];
    let endpointStatus = "accessible";
    let enumerationComplete = false;
    let terminationReason = "page-limit-reached";
    for (let page = 1; page <= 16; page += 1) {
      const items = await fetchWooPage(w.host, page);
      if (!items) {
        endpointStatus = page === 1 ? "unavailable-or-non-json" : "partial-after-page-failure";
        terminationReason = "request-timeout-or-non-json-response";
        break;
      }
      if (items.length === 0) {
        enumerationComplete = true;
        terminationReason = "empty-page";
        break;
      }
      pagesFetched += 1;
      productsObserved += items.length;
      for (const p of items) {
        const avg = Number(p.average_rating || 0);
        const count = Number(p.review_count || 0);
        if (!Number.isFinite(avg) || avg <= 0 || !Number.isFinite(count) || count <= 0) {
          continue;
        }
        ratedProductsObserved += 1;
        const permalink = String(p.permalink || "");
        let slug = "";
        try {
          const segs = new URL(permalink).pathname.split("/").filter(Boolean);
          slug = (segs[segs.length - 1] || "").toLowerCase();
        } catch {
          // ignore
        }
        const title = String(p.name || "");
        const fragId =
          fragByHostSlug.get(`${w.host}::${slug}`) ||
          fragByBrandNorm.get(`${w.brandId}::${norm(title)}`);
        if (!fragId) {
          unmatchedRatedProducts.push({ title, permalink, averageRating: avg, reviewCount: count });
          continue;
        }
        matchedRatedProducts += 1;
        if (existingKeys.has(`${fragId}::${w.platform}`)) continue;

        snapshots.push({
          fragranceId: fragId,
          sourcePlatform: w.platform,
          sourceFragranceId: String(p.id || slug),
          sourceUrl: permalink,
          overallRating: Number(avg.toFixed(2)),
          maximumRating: 5,
          normalizedRating: Number(avg.toFixed(3)),
          voteCount: count,
          reviewCount: count,
          scentRating: null,
          longevityRating: null,
          sillageRating: null,
          projectionRating: null,
          bottleRating: null,
          valueRating: null,
          popularityRank: null,
          collectionCount: null,
          wishlistCount: null,
          favoriteCount: null,
          trendScore: null,
          dataOrigin: "official-woocommerce-store",
          collectedAt: today,
          verificationStatus: "verified-source",
        });
        existingKeys.add(`${fragId}::${w.platform}`);
        added += 1;
      }
      if (items.length < 50) {
        enumerationComplete = true;
        terminationReason = "short-final-page";
        break;
      }
    }
    hostAudit.push({
      host: w.host,
      brandId: w.brandId,
      sourcePlatform: w.platform,
      endpointStatus,
      enumerationComplete,
      terminationReason,
      pagesFetched,
      productsObserved,
      ratedProductsObserved,
      matchedRatedProducts,
      unmatchedRatedProducts,
      checkedAt: today,
    });
  }

  if (added > 0) {
    await writeFile(
      "data/ratings/snapshots.json",
      `${JSON.stringify(snapshots, null, 2)}\n`,
      "utf8",
    );
  }
  await mkdir("reports/ratings", { recursive: true });
  await writeFile(
    "reports/ratings/woo-store-acquisition-audit.json",
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        policy:
          "Public WooCommerce Store API aggregates only; no written review text acquired and no access restrictions bypassed.",
        addedOfficialWooRatings: added,
        totalSnapshots: snapshots.length,
        hosts: hostAudit,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  console.log({ addedOfficialWooRatings: added, totalSnapshots: snapshots.length, hosts: hostAudit });
}

main();
