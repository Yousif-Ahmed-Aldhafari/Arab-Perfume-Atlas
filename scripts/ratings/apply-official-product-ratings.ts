import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { RatingSnapshot } from "./compute-intelligence";

type Evidence = {
  sourcePlatform: string;
  sourceUrl: string;
  overallRating: number;
  voteCount: number;
  reviewCount: number;
  verifiedAt: string;
};

type Fragrance = {
  id: string;
  nameEn: string;
  brandId: string;
  officialUrl: string | null;
  productCategory: string;
};

function canonicalUrl(value: string): string {
  const url = new URL(value);
  url.hash = "";
  url.search = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
  return url.toString();
}

async function main() {
  const fragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Fragrance[];
  const evidence = JSON.parse(
    await readFile("data/ratings/official-product-evidence.json", "utf8"),
  ) as Evidence[];
  const snapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as RatingSnapshot[];

  const fragranceByUrl = new Map<string, Fragrance>();
  for (const fragrance of fragrances) {
    if (!fragrance.officialUrl) continue;
    const url = canonicalUrl(fragrance.officialUrl);
    if (fragranceByUrl.has(url)) {
      throw new Error(`Ambiguous canonical official URL: ${url}`);
    }
    fragranceByUrl.set(url, fragrance);
  }

  const evidenceKeys = new Set<string>();
  const applied: Array<Record<string, unknown>> = [];
  let inserted = 0;
  let updated = 0;

  for (const item of evidence) {
    if (item.overallRating <= 0 || item.overallRating > 5) {
      throw new Error(`Invalid official rating at ${item.sourceUrl}`);
    }
    if (item.voteCount <= 0 || item.reviewCount < 0) {
      throw new Error(`Invalid official counts at ${item.sourceUrl}`);
    }

    const officialUrl = canonicalUrl(item.sourceUrl);
    const fragrance = fragranceByUrl.get(officialUrl);
    if (!fragrance) throw new Error(`No exact canonical match for ${item.sourceUrl}`);
    if (fragrance.productCategory !== "fragrance") {
      throw new Error(`Official rating is not an in-scope fragrance: ${fragrance.id}`);
    }

    const evidenceKey = `${item.sourcePlatform}::${officialUrl}`;
    if (evidenceKeys.has(evidenceKey)) throw new Error(`Duplicate evidence: ${evidenceKey}`);
    evidenceKeys.add(evidenceKey);

    const next: RatingSnapshot = {
      fragranceId: fragrance.id,
      sourcePlatform: item.sourcePlatform,
      sourceFragranceId: null,
      sourceUrl: item.sourceUrl,
      overallRating: item.overallRating,
      maximumRating: 5,
      normalizedRating: item.overallRating,
      voteCount: item.voteCount,
      reviewCount: item.reviewCount,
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
      dataOrigin: "official-product-page",
      collectedAt: item.verifiedAt,
      verificationStatus: "verified-source",
    };

    const index = snapshots.findIndex(
      (snapshot) =>
        snapshot.fragranceId === fragrance.id &&
        snapshot.sourcePlatform === item.sourcePlatform,
    );
    if (index === -1) {
      snapshots.push(next);
      inserted += 1;
    } else {
      snapshots[index] = next;
      updated += 1;
    }

    applied.push({
      fragranceId: fragrance.id,
      fragranceName: fragrance.nameEn,
      brandId: fragrance.brandId,
      sourcePlatform: item.sourcePlatform,
      sourceUrl: item.sourceUrl,
      overallRating: item.overallRating,
      voteCount: item.voteCount,
      reviewCount: item.reviewCount,
      verifiedAt: item.verifiedAt,
      matchMethod: "exact-canonical-official-url",
      verificationStatus: "verified-source",
    });
  }

  await writeFile(
    "data/ratings/snapshots.json",
    `${JSON.stringify(snapshots, null, 2)}\n`,
    "utf8",
  );
  await mkdir("reports/ratings", { recursive: true });
  await writeFile(
    "reports/ratings/official-product-acquisition.json",
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        policy:
          "Only public aggregate ratings matched by exact canonical official product URL; written review text is not acquired.",
        evidenceRecords: evidence.length,
        inserted,
        updated,
        records: applied,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  console.log({ evidenceRecords: evidence.length, inserted, updated });
}

main();
