import { readFile } from "node:fs/promises";
import type { RatingSnapshot } from "../ratings/compute-intelligence";
import {
  partitionIdentityEligibleSnapshots,
  ratingIdentityKey,
  type RatingIdentityQuarantine,
} from "../ratings/identity-policy";

async function main() {
  const snapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as RatingSnapshot[];

  const intel = JSON.parse(
    await readFile("data/ratings/intelligence.json", "utf8"),
  ) as {
    items: Record<
      string,
      {
        fragranceId: string;
        overallNormalizedRating: number | null;
        fameScore: number | null;
        trendScore: number | null;
        snapshotCount: number;
        sources: Array<{ platform: string; url: string }>;
      }
    >;
  };
  const quarantine = JSON.parse(
    await readFile("data/ratings/identity-quarantine.json", "utf8"),
  ) as RatingIdentityQuarantine;
  const publicMap = JSON.parse(
    await readFile("public/data/atlas-ratings.json", "utf8"),
  ) as Record<string, { src?: Array<{ p: string; u: string }> }>;

  const errors: string[] = [];

  if (quarantine.schemaVersion !== "atlas-rating-identity-quarantine-v1") {
    errors.push(`Unsupported identity quarantine schema: ${quarantine.schemaVersion}`);
  }
  if (quarantine.matcherVersion !== "parfumo-normalized-name-v1") {
    errors.push(`Unsupported identity quarantine matcher: ${quarantine.matcherVersion}`);
  }
  const quarantineKeys = quarantine.entries.map(ratingIdentityKey);
  if (new Set(quarantineKeys).size !== quarantineKeys.length) {
    errors.push("Duplicate identity quarantine entries detected");
  }
  for (const entry of quarantine.entries) {
    if (!["pending-identity-review", "rejected-identity"].includes(entry.status)) {
      errors.push(`Invalid identity quarantine status on ${entry.fragranceId}`);
    }
    if (!entry.fragranceId || !entry.sourcePlatform || !entry.sourceUrl) {
      errors.push("Identity quarantine entry is missing a required key field");
    }
  }

  for (const s of snapshots) {
    if (!s.sourceUrl || !/^https:\/\//.test(s.sourceUrl)) {
      errors.push(`Invalid sourceUrl on ${s.fragranceId}`);
    }
    if (s.overallRating !== null) {
      if (s.overallRating < 0 || s.overallRating > s.maximumRating) {
        errors.push(
          `Rating out of range on ${s.fragranceId}: ${s.overallRating}/${s.maximumRating}`,
        );
      }
      if (s.normalizedRating !== null) {
        const expected = (s.overallRating / s.maximumRating) * 5;
        if (Math.abs(s.normalizedRating - expected) > 0.05) {
          errors.push(`Normalization mismatch on ${s.fragranceId}`);
        }
      }
    }
    if (s.voteCount !== null && s.voteCount < 0) {
      errors.push(`Negative voteCount on ${s.fragranceId}`);
    }
    if (s.reviewCount !== null && s.reviewCount < 0) {
      errors.push(`Negative reviewCount on ${s.fragranceId}`);
    }
  }

  for (const [fid, item] of Object.entries(intel.items)) {
    if (
      item.fameScore !== null &&
      (item.fameScore < 0 || item.fameScore > 100)
    ) {
      errors.push(`Fame score out of [0,100] on ${fid}: ${item.fameScore}`);
    }
    if (item.trendScore !== null && item.snapshotCount < 2) {
      errors.push(`Unsupported trendScore without >=2 snapshots on ${fid}`);
    }
  }

  const blockedKeys = new Set(quarantineKeys);
  for (const [fid, item] of Object.entries(intel.items)) {
    for (const source of item.sources) {
      if (blockedKeys.has(ratingIdentityKey({ fragranceId: fid, sourcePlatform: source.platform, sourceUrl: source.url }))) {
        errors.push(`Identity-quarantined source leaked into intelligence on ${fid}`);
      }
    }
  }
  for (const [fid, item] of Object.entries(publicMap)) {
    for (const source of item.src || []) {
      if (blockedKeys.has(ratingIdentityKey({ fragranceId: fid, sourcePlatform: source.p, sourceUrl: source.u }))) {
        errors.push(`Identity-quarantined source leaked into public ratings on ${fid}`);
      }
    }
  }

  const { eligible } = partitionIdentityEligibleSnapshots(snapshots, quarantine);
  const expectedIds = new Set(eligible.map((snapshot) => snapshot.fragranceId));
  const intelligenceIds = new Set(Object.keys(intel.items));
  const publicIds = new Set(Object.keys(publicMap));
  for (const fid of expectedIds) {
    if (!intelligenceIds.has(fid)) errors.push(`Eligible rating missing from intelligence on ${fid}`);
    if (!publicIds.has(fid)) errors.push(`Eligible rating missing from public ratings on ${fid}`);
  }
  for (const fid of intelligenceIds) {
    if (!expectedIds.has(fid)) errors.push(`Intelligence item has no identity-eligible snapshot on ${fid}`);
  }
  for (const fid of publicIds) {
    if (!expectedIds.has(fid)) errors.push(`Public rating has no identity-eligible snapshot on ${fid}`);
  }

  console.log(
    JSON.stringify(
      {
        snapshotsChecked: snapshots.length,
        identityQuarantineEntriesChecked: quarantine.entries.length,
        intelligenceItemsChecked: Object.keys(intel.items).length,
        errors: errors.length,
        sampleErrors: errors.slice(0, 10),
      },
      null,
      2,
    ),
  );
  if (errors.length > 0) process.exit(1);
}

main();
