import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  computeBayesianWR,
  fameClassification,
  sampleSizeTier,
} from "../../src/ratingsMath";
import {
  partitionIdentityEligibleSnapshots,
  type RatingIdentityQuarantine,
} from "./identity-policy";

export type RatingSnapshot = {
  fragranceId: string;
  sourcePlatform: string;
  sourceFragranceId: string | null;
  sourceUrl: string;
  overallRating: number | null;
  maximumRating: number;
  normalizedRating: number | null;
  voteCount: number | null;
  reviewCount: number | null;
  scentRating: number | null;
  longevityRating: number | null;
  sillageRating: number | null;
  projectionRating: number | null;
  bottleRating: number | null;
  valueRating: number | null;
  popularityRank: number | null;
  collectionCount: number | null;
  wishlistCount: number | null;
  favoriteCount: number | null;
  trendScore: number | null;
  dataOrigin: string;
  collectedAt: string;
  verificationStatus: string;
};

async function main() {
  const rawSnapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as RatingSnapshot[];
  const quarantine = JSON.parse(
    await readFile("data/ratings/identity-quarantine.json", "utf8"),
  ) as RatingIdentityQuarantine;
  const { eligible: snapshots, quarantined: quarantinedSnapshots } =
    partitionIdentityEligibleSnapshots(rawSnapshots, quarantine);

  const allFragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as { id: string; brand: string }[];

  // Group snapshots by fragranceId and keep latest snapshot per sourcePlatform
  const byFragrance = new Map<string, RatingSnapshot[]>();
  const datesByFragrance = new Map<string, Set<string>>();

  for (const s of snapshots) {
    const arr = byFragrance.get(s.fragranceId) || [];
    arr.push(s);
    byFragrance.set(s.fragranceId, arr);

    const dSet = datesByFragrance.get(s.fragranceId) || new Set<string>();
    dSet.add(s.collectedAt);
    datesByFragrance.set(s.fragranceId, dSet);
  }

  // Deduplicate by sourcePlatform (latest snapshot per platform)
  const latestPerFragrance = new Map<string, RatingSnapshot[]>();
  for (const [fid, list] of byFragrance.entries()) {
    const byPlatform = new Map<string, RatingSnapshot>();
    for (const item of list) {
      const prev = byPlatform.get(item.sourcePlatform);
      if (!prev || item.collectedAt >= prev.collectedAt) {
        byPlatform.set(item.sourcePlatform, item);
      }
    }
    latestPerFragrance.set(fid, [...byPlatform.values()]);
  }

  // Population mean C across rated fragrances
  const ratedValues: number[] = [];
  const logVotes: number[] = [];

  for (const list of latestPerFragrance.values()) {
    const primary = list[0];
    if (primary.normalizedRating !== null) ratedValues.push(primary.normalizedRating);
    if (primary.voteCount !== null && primary.voteCount > 0)
      logVotes.push(Math.log1p(primary.voteCount));
  }

  const C =
    ratedValues.length > 0
      ? Number(
          (ratedValues.reduce((a, b) => a + b, 0) / ratedValues.length).toFixed(3),
        )
      : 3.8;
  const m = 25; // Configurable minimum vote threshold
  const minLogV = logVotes.length ? Math.min(...logVotes) : 0;
  const maxLogV = logVotes.length ? Math.max(...logVotes) : 1;

  const intelligence: Record<string, unknown> = {};
  const publicMap: Record<string, unknown> = {};

  for (const [fid, list] of latestPerFragrance.entries()) {
    const primary = list[0];
    const v = primary.voteCount ?? 0;
    const R = primary.normalizedRating;
    const bayesianWR = R !== null && v > 0 ? computeBayesianWR(R, v, m, C) : null;

    let fameScore: number | null = null;
    if (primary.voteCount !== null && primary.voteCount > 0 && maxLogV > minLogV) {
      const lv = Math.log1p(primary.voteCount);
      fameScore = Math.round(((lv - minLogV) / (maxLogV - minLogV)) * 100);
    }

    const tier = sampleSizeTier(primary.voteCount);
    const fameClass = fameClassification(fameScore);
    const snapshotDates = datesByFragrance.get(fid)?.size ?? 0;
    // Trending strictly requires >= 2 historical snapshots
    const trendScore = snapshotDates >= 2 ? primary.trendScore : null;

    const record = {
      fragranceId: fid,
      methodologyVersion: "atlas-intel-v1.0",
      populationMeanC: C,
      voteThresholdM: m,
      overallNormalizedRating: R,
      bayesianScore: bayesianWR,
      voteCount: primary.voteCount,
      reviewCount: primary.reviewCount,
      scentRating: primary.scentRating,
      longevityRating: primary.longevityRating,
      sillageRating: primary.sillageRating,
      bottleRating: primary.bottleRating,
      valueRating: primary.valueRating,
      fameScore,
      fameLabelAr: fameClass.ar,
      fameLabelEn: fameClass.en,
      confidenceKey: tier.key,
      confidenceAr: tier.ar,
      confidenceEn: tier.en,
      trendScore,
      snapshotCount: snapshotDates,
      lastUpdated: primary.collectedAt,
      sources: list.map((s) => ({
        platform: s.sourcePlatform,
        url: s.sourceUrl,
        originalRating: s.overallRating,
        maxRating: s.maximumRating,
        normalizedRating: s.normalizedRating,
        voteCount: s.voteCount,
        reviewCount: s.reviewCount,
        collectedAt: s.collectedAt,
      })),
    };

    intelligence[fid] = record;
    publicMap[fid] = {
      r: R,
      wr: bayesianWR,
      v: primary.voteCount,
      rev: primary.reviewCount,
      sc: primary.scentRating,
      lg: primary.longevityRating,
      sg: primary.sillageRating,
      bt: primary.bottleRating,
      fs: fameScore,
      fa: fameClass.ar,
      fe: fameClass.en,
      ca: tier.ar,
      ce: tier.en,
      dt: primary.collectedAt,
      src: list.map((s) => ({
        p: s.sourcePlatform,
        u: s.sourceUrl,
        o: s.overallRating,
        m: s.maximumRating,
      })),
    };
  }

  await mkdir("public/data", { recursive: true });
  await writeFile(
    "data/ratings/intelligence.json",
    JSON.stringify(
      {
        methodologyVersion: "atlas-intel-v1.0",
        generatedAt: new Date().toISOString(),
        populationMeanC: C,
        voteThresholdM: m,
        items: intelligence,
      },
      null,
      2,
    ),
    "utf8",
  );
  await writeFile(
    "public/data/atlas-ratings.json",
    JSON.stringify(publicMap),
    "utf8",
  );

  const arabianIds = new Set(allFragrances.map((f) => f.id));
  const arabianRated = Object.keys(intelligence).filter((id) =>
    arabianIds.has(id),
  );
  const refRated = Object.keys(intelligence).filter((id) =>
    id.startsWith("ref:"),
  );

  const coverage = {
    generatedAt: new Date().toISOString(),
    totalFragrancesInCatalog: allFragrances.length,
    rawSnapshots: rawSnapshots.length,
    identityEligibleSnapshots: snapshots.length,
    identityQuarantinedSnapshots: quarantinedSnapshots.length,
    identityQuarantinedFragrances: new Set(
      quarantinedSnapshots.map((snapshot) => snapshot.fragranceId),
    ).size,
    totalRatedEntries: Object.keys(intelligence).length,
    arabianFragrancesRated: arabianRated.length,
    referenceFragrancesRated: refRated.length,
    withLongevity: Object.values(intelligence).filter(
      (x: unknown) => (x as { longevityRating: number | null }).longevityRating !== null,
    ).length,
    withSillage: Object.values(intelligence).filter(
      (x: unknown) => (x as { sillageRating: number | null }).sillageRating !== null,
    ).length,
    withFameScore: Object.values(intelligence).filter(
      (x: unknown) => (x as { fameScore: number | null }).fameScore !== null,
    ).length,
    withTrendingScore: Object.values(intelligence).filter(
      (x: unknown) => (x as { trendScore: number | null }).trendScore !== null,
    ).length,
    populationMeanC: C,
    voteThresholdM: m,
  };

  await mkdir("reports/ratings", { recursive: true });
  await writeFile(
    "reports/ratings/coverage.json",
    JSON.stringify(coverage, null, 2),
    "utf8",
  );
  console.log("Intelligence computed:", JSON.stringify(coverage, null, 2));
}

if (process.argv[1]?.endsWith("compute-intelligence.ts")) {
  main();
}
