import { readFile } from "node:fs/promises";
import type { RatingSnapshot } from "../ratings/compute-intelligence";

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
      }
    >;
  };

  const errors: string[] = [];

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

  console.log(
    JSON.stringify(
      {
        snapshotsChecked: snapshots.length,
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
