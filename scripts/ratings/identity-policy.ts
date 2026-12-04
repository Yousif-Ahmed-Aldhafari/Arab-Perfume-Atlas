export type SnapshotIdentity = {
  fragranceId: string;
  sourcePlatform: string;
  sourceUrl: string;
};

export type RatingIdentityQuarantineEntry = SnapshotIdentity & {
  sourceFragranceId: string | null;
  matchMethod: string;
  targetName: string;
  targetBrand: string;
  tokenOverlap: number;
  reason: string;
  status: "pending-identity-review" | "rejected-identity";
  auditedAt: string;
};

export type RatingIdentityQuarantine = {
  schemaVersion: string;
  matcherVersion: string;
  generatedAt: string;
  entries: RatingIdentityQuarantineEntry[];
};

const normalizeUrl = (value: string) => value.trim().replace(/\/+$/, "");

export function ratingIdentityKey(identity: SnapshotIdentity): string {
  return [
    identity.fragranceId.trim(),
    identity.sourcePlatform.trim().toLowerCase(),
    normalizeUrl(identity.sourceUrl),
  ].join("::");
}

export function partitionIdentityEligibleSnapshots<T extends SnapshotIdentity>(
  snapshots: T[],
  quarantine: RatingIdentityQuarantine,
): { eligible: T[]; quarantined: T[] } {
  const blocked = new Set(quarantine.entries.map(ratingIdentityKey));
  const eligible: T[] = [];
  const quarantined: T[] = [];
  for (const snapshot of snapshots) {
    (blocked.has(ratingIdentityKey(snapshot)) ? quarantined : eligible).push(snapshot);
  }
  return { eligible, quarantined };
}
