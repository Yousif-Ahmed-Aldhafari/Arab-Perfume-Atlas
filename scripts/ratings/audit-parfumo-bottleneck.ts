import { readdir, readFile, writeFile } from "node:fs/promises";
import { parseParfumoPage } from "./acquire-parfumo";
import type { RatingIdentityQuarantine } from "./identity-policy";

type Target = { id: string; brand: string; nameEn: string; kind: "arabian" | "reference" };
type Method = "exact" | "exact-brand-stripped" | "index-contains-query" | "query-contains-index";
type Match = Target & { url: string; method: Method };

const CACHE = ".cache/parfumo";
const norm = (value: string) => value.toLowerCase().replace(/[’']/g, "").replace(/\b(eau de parfum|eau de toilette|extrait de parfum|parfum|edp|edt|for men|for women|pour homme|pour femme)\b/gi, "").replace(/[^a-z0-9]+/g, " ").trim();
const safeFile = (id: string) => `perf_${id.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80)}.html`;
const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function brandMappings(source: string): Record<string, string[]> {
  const block = source.match(/const PARFUMO_BRAND_SLUGS[^=]*=\s*\{([\s\S]*?)\n\};/)?.[1] || "";
  const result: Record<string, string[]> = {};
  for (const match of block.matchAll(/^\s*"([^"]+)":\s*\[([^\]]+)\]/gm)) {
    result[match[1]] = [...match[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  }
  return result;
}

function findReferenceBrand(name: string, mappings: Record<string, string[]>): string {
  return Object.keys(mappings).find((key) => name.toLowerCase().startsWith(`${key.toLowerCase()} `)) || name.split(" ")[0];
}

async function main() {
  const [fragrances, references, snapshots, identityReviews, acquisitionSource, files] = await Promise.all([
    readFile("data/fragrances/fragrances.json", "utf8").then((x) => JSON.parse(x) as Array<{ id: string; brand: string; nameEn: string }>),
    readFile("data/reference-fragrances/references.json", "utf8").then((x) => JSON.parse(x) as Array<{ id: string; nameEn: string }>),
    readFile("data/ratings/snapshots.json", "utf8").then((x) => JSON.parse(x) as Array<{ fragranceId: string; sourcePlatform: string; sourceUrl: string; sourceFragranceId: string | null }>),
    readFile("data/ratings/identity-reviews.json", "utf8").then((x) => JSON.parse(x) as { entries: Array<{ fragranceId: string; sourcePlatform: string; sourceUrl: string; decision: "verified-match" | "rejected-match" }> }),
    readFile("scripts/ratings/acquire-parfumo.ts", "utf8"),
    readdir(CACHE),
  ]);
  const mappings = brandMappings(acquisitionSource);
  const brandFiles = files.filter((x) => x.startsWith("brand_") && x.endsWith(".html"));
  const perfumeFiles = files.filter((x) => x.startsWith("perf_") && x.endsWith(".html"));

  const indices = new Map<string, Map<string, string>>();
  const allUrls = new Set<string>();
  for (const file of brandFiles) {
    const slug = file.replace(/^brand_/, "").replace(/_p\d+\.html$/, "");
    const html = await readFile(`${CACHE}/${file}`, "utf8");
    const index = indices.get(slug) || new Map<string, string>();
    const regex = new RegExp(`href=["'](https://www\\.parfumo\\.com/Perfumes/${escapeRe(slug)}/[^"'#?]+)`, "gi");
    for (const hit of html.matchAll(regex)) {
      const url = hit[1];
      const tail = url.split("/").pop() || "";
      const key = norm(tail.replace(/-\d+$/, "").replace(/-/g, " "));
      allUrls.add(url);
      if (key && !index.has(key)) index.set(key, url);
    }
    indices.set(slug, index);
  }

  const targets: Target[] = [
    ...fragrances.map((x) => ({ ...x, kind: "arabian" as const })),
    ...references.map((x) => {
      const brand = findReferenceBrand(x.nameEn, mappings);
      return { id: `ref:${x.id}`, brand, nameEn: x.nameEn.slice(brand.length).trim() || x.nameEn, kind: "reference" as const };
    }),
  ];
  const matches: Match[] = [];
  const unmatched: Target[] = [];
  for (const target of targets) {
    const query = norm(target.nameEn);
    const stripped = norm(target.nameEn.replace(new RegExp(`^${escapeRe(target.brand)}\\s+`, "i"), ""));
    let found: Match | null = null;
    for (const slug of mappings[target.brand] || []) {
      const index = indices.get(slug);
      if (!index) continue;
      if (index.has(query)) { found = { ...target, url: index.get(query)!, method: "exact" }; break; }
      if (stripped && index.has(stripped)) { found = { ...target, url: index.get(stripped)!, method: "exact-brand-stripped" }; break; }
      for (const [key, url] of index) {
        if (stripped.length > 4 && key.includes(stripped)) { found = { ...target, url, method: "index-contains-query" }; break; }
        if (stripped.length > 4 && stripped.includes(key)) { found = { ...target, url, method: "query-contains-index" }; break; }
      }
      if (found) break;
    }
    if (found) matches.push(found); else unmatched.push(target);
  }

  let challengePages = 0;
  let ratedPages = 0;
  let unratedPages = 0;
  for (const file of perfumeFiles) {
    const html = await readFile(`${CACHE}/${file}`, "utf8");
    if (/Just a moment\.\.\.|cf-chl-/i.test(html)) { challengePages += 1; continue; }
    const canonical = html.match(/<link rel=["']canonical["'] href=["']([^"']+)/i)?.[1] || "https://www.parfumo.com/";
    if (parseParfumoPage(html, canonical)) ratedPages += 1; else unratedPages += 1;
  }

  const matchById = new Map(matches.map((x) => [x.id, x]));
  const fuzzySnapshotCandidates = snapshots.map((snapshot) => ({ snapshot, match: matchById.get(snapshot.fragranceId) })).filter((x) => x.match && !x.match.method.startsWith("exact"));
  const normalizeUrl = (value: string) => value.trim().replace(/\/+$/, "");
  const reviewKey = (value: { fragranceId: string; sourcePlatform: string; sourceUrl: string }) => `${value.fragranceId}::${value.sourcePlatform.toLowerCase()}::${normalizeUrl(value.sourceUrl)}`;
  const reviewsByKey = new Map(identityReviews.entries.map((review) => [reviewKey(review), review]));
  const fuzzySnapshots = fuzzySnapshotCandidates.filter(({ snapshot, match }) => normalizeUrl(snapshot.sourceUrl) === normalizeUrl(match!.url));
  const reconstructionConflicts = fuzzySnapshotCandidates.filter(({ snapshot, match }) => normalizeUrl(snapshot.sourceUrl) !== normalizeUrl(match!.url)).map(({ snapshot, match }) => ({
    fragranceId: snapshot.fragranceId,
    storedSourceUrl: snapshot.sourceUrl,
    reconstructedSourceUrl: match!.url,
    reconstructedMethod: match!.method,
  }));
  const auditTime = new Date().toISOString();
  const tokenOverlapFor = (match: Match) => {
    const targetTokens = new Set(norm(match.nameEn).split(" ").filter(Boolean));
    const urlTokens = new Set(norm(match.url.split("/").pop() || "").split(" ").filter(Boolean));
    const intersection = [...targetTokens].filter((x) => urlTokens.has(x)).length;
    return targetTokens.size ? Number((intersection / targetTokens.size).toFixed(3)) : 0;
  };
  const identityQuarantine: RatingIdentityQuarantine = {
    schemaVersion: "atlas-rating-identity-quarantine-v1",
    matcherVersion: "parfumo-normalized-name-v1",
    generatedAt: auditTime,
    entries: fuzzySnapshots.filter(({ snapshot }) => reviewsByKey.get(reviewKey(snapshot))?.decision !== "verified-match").map(({ snapshot, match }) => ({
      fragranceId: snapshot.fragranceId,
      sourcePlatform: snapshot.sourcePlatform,
      sourceUrl: snapshot.sourceUrl,
      sourceFragranceId: snapshot.sourceFragranceId,
      matchMethod: match!.method,
      targetName: match!.nameEn,
      targetBrand: match!.brand,
      tokenOverlap: tokenOverlapFor(match!),
      reason: reviewsByKey.get(reviewKey(snapshot))?.decision === "rejected-match" ? "Individual review found that the source page belongs to a different fragrance identity." : "Substring-derived candidate requires individual fragrance identity verification.",
      status: reviewsByKey.get(reviewKey(snapshot))?.decision === "rejected-match" ? "rejected-identity" as const : "pending-identity-review" as const,
      auditedAt: auditTime,
    })).sort((a, b) => a.fragranceId.localeCompare(b.fragranceId) || a.sourceUrl.localeCompare(b.sourceUrl)),
  };
  const lowTokenOverlap = fuzzySnapshots.map(({ snapshot, match }) => {
    return { fragranceId: snapshot.fragranceId, nameEn: match!.nameEn, url: match!.url, method: match!.method, tokenOverlap: tokenOverlapFor(match!) };
  }).filter((x) => x.tokenOverlap < 0.5).sort((a, b) => a.tokenOverlap - b.tokenOverlap);

  const cacheNameGroups = new Map<string, string[]>();
  for (const match of matches) cacheNameGroups.set(safeFile(match.id), [...(cacheNameGroups.get(safeFile(match.id)) || []), match.id]);
  const collisions = [...cacheNameGroups.entries()].filter(([, ids]) => ids.length > 1).map(([file, ids]) => ({ file, ids }));
  const mappedBrands = new Set(Object.keys(mappings));
  const missingBrandMappings = [...new Set(fragrances.map((x) => x.brand).filter((x) => !mappedBrands.has(x)))].map((brand) => ({ brand, fragrances: fragrances.filter((x) => x.brand === brand).length })).sort((a, b) => b.fragrances - a.fragrances);
  const cachedNames = new Set(perfumeFiles);
  const uncachedMatches = matches.filter((x) => !cachedNames.has(safeFile(x.id)));
  const methodCounts = matches.reduce<Record<string, number>>((acc, x) => ((acc[x.method] = (acc[x.method] || 0) + 1), acc), {});
  const normalizedKeys = new Set([...indices.values()].flatMap((x) => [...x.keys()]));

  const report = {
    auditedAt: new Date().toISOString(), readOnlyAudit: true,
    indexed: { cachedBrandPages: brandFiles.length, uniqueUrls: allUrls.size, uniqueNormalizedKeys: normalizedKeys.size },
    targets: { total: targets.length, arabian: fragrances.length, references: references.length },
    matching: { matched: matches.length, unmatched: unmatched.length, methodCounts, uncachedMatched: uncachedMatches.length },
    cache: { perfumePages: perfumeFiles.length, challengePages, ratedPages, validPagesWithoutRatingMetadata: unratedPages, filenameCollisions: collisions },
    snapshots: { total: snapshots.length, fuzzyDerivedCandidates: fuzzySnapshots.length, identityReviewed: identityReviews.entries.length, verifiedFuzzyMatches: identityReviews.entries.filter((x) => x.decision === "verified-match").length, rejectedFuzzyMatches: identityReviews.entries.filter((x) => x.decision === "rejected-match").length, remainingQuarantine: identityQuarantine.entries.length, lowTokenOverlapRequiringPriorityReview: lowTokenOverlap.length, reconstructionConflicts: reconstructionConflicts.length },
    reconstructionConflicts,
    missingBrandMappings, riskySnapshotCandidates: lowTokenOverlap,
    conclusions: [
      "Historical indexed/matched/snapshot populations cannot be reconstructed without persisted per-run manifests.",
      "Valid cached pages without rating metadata must not be repeatedly fetched merely because no rating exists.",
      "Substring-derived snapshots require identity review; a URL match is not proof of fragrance identity.",
      "Cache filenames truncated to 80 characters are not collision-safe.",
    ],
    requiredNextControls: [
      "Replace substring acceptance with brand-aware scored candidates and explicit category compatibility.",
      "Persist target ID, URL, match method, score, page title, outcome, and timestamp for every run.",
      "Use full identity plus URL hash for collision-free cache keys.",
      "Quarantine fuzzy-derived snapshots before using them for rankings or fame.",
    ],
  };
  await writeFile("data/ratings/identity-quarantine.json", JSON.stringify(identityQuarantine, null, 2));
  await writeFile("reports/parfumo-acquisition-gap-audit.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ indexed: report.indexed, matching: report.matching, cache: { ...report.cache, filenameCollisions: collisions.length }, snapshots: report.snapshots, unmappedBrands: missingBrandMappings.length }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
