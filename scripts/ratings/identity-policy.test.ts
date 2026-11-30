import { describe, expect, it } from "vitest";
import {
  partitionIdentityEligibleSnapshots,
  ratingIdentityKey,
  type RatingIdentityQuarantine,
} from "./identity-policy";

const quarantine: RatingIdentityQuarantine = {
  schemaVersion: "atlas-rating-identity-quarantine-v1",
  matcherVersion: "parfumo-normalized-name-v1",
  generatedAt: "2026-12-01T00:00:00.000Z",
  entries: [
    {
      fragranceId: "arabian-1",
      sourcePlatform: "Parfumo",
      sourceUrl: "https://www.parfumo.com/Perfumes/Brand/Wrong_Match",
      sourceFragranceId: "123",
      matchMethod: "query-contains-index",
      targetName: "Wrong Match Extended",
      targetBrand: "Brand",
      tokenOverlap: 0.667,
      reason: "Substring candidate requires individual identity verification.",
      status: "pending-identity-review",
      auditedAt: "2026-12-01T00:00:00.000Z",
    },
  ],
};

describe("rating snapshot identity policy", () => {
  it("normalizes platform case and trailing URL slashes in quarantine keys", () => {
    expect(
      ratingIdentityKey({
        fragranceId: "arabian-1",
        sourcePlatform: "parfumo",
        sourceUrl: "https://www.parfumo.com/Perfumes/Brand/Wrong_Match/",
      }),
    ).toBe(ratingIdentityKey(quarantine.entries[0]));
  });

  it("quarantines only the uncertain source snapshot and preserves independent evidence", () => {
    const snapshots = [
      {
        fragranceId: "arabian-1",
        sourcePlatform: "Parfumo",
        sourceUrl: "https://www.parfumo.com/Perfumes/Brand/Wrong_Match/",
      },
      {
        fragranceId: "arabian-1",
        sourcePlatform: "Authorized Retailer",
        sourceUrl: "https://retailer.example/arabian-1",
      },
      {
        fragranceId: "arabian-2",
        sourcePlatform: "Parfumo",
        sourceUrl: "https://www.parfumo.com/Perfumes/Brand/Exact_Match",
      },
    ];

    const result = partitionIdentityEligibleSnapshots(snapshots, quarantine);
    expect(result.quarantined).toEqual([snapshots[0]]);
    expect(result.eligible).toEqual([snapshots[1], snapshots[2]]);
  });
});
