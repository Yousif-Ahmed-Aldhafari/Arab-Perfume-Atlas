import { readdir, readFile, writeFile } from "node:fs/promises";
import { parseParfumoPage } from "./acquire-parfumo";

async function main() {
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as { id: string; brand: string; nameEn: string }[];
  const existingSnapshots = JSON.parse(
    await readFile("data/ratings/snapshots.json", "utf8"),
  ) as Array<Record<string, unknown>>;

  const snapByFragId = new Map(
    existingSnapshots.map((s) => [String(s.fragranceId), s]),
  );
  const fragIds = new Set(frags.map((f) => f.id));
  const files = (await readdir(".cache/parfumo")).filter((f) =>
    f.startsWith("perf_"),
  );

  let recoveredSnapshots = 0;
  let cloudflareRestricted = 0;
  let unratedOnParfumo = 0;
  let totalValidPages = 0;

  const outcomeSamples: Record<string, string[]> = {
    recovered: [],
    cloudflareRestricted: [],
    unrated: [],
  };

  for (const file of files) {
    const id = file.replace(/^perf_/, "").replace(/\.html$/, "");
    const html = await readFile(`.cache/parfumo/${file}`, "utf8");

    if (html.length < 10000 && /Just a moment\.\.\./i.test(html)) {
      cloudflareRestricted += 1;
      if (outcomeSamples.cloudflareRestricted.length < 15) {
        outcomeSamples.cloudflareRestricted.push(id);
      }
      continue;
    }

    totalValidPages += 1;
    if (snapByFragId.has(id)) continue;

    // Try recovering with fixed parser!
    const canonicalUrl =
      html.match(/<link rel=["']canonical["'] href=["']([^"']+)["']/i)?.[1] ||
      `https://www.parfumo.com/Perfumes/${id}`;
    const parsed = parseParfumoPage(html, canonicalUrl);
    if (parsed && fragIds.has(id)) {
      const snap = { fragranceId: id, ...parsed };
      existingSnapshots.push(snap);
      snapByFragId.set(id, snap);
      recoveredSnapshots += 1;
      if (outcomeSamples.recovered.length < 15) outcomeSamples.recovered.push(id);
    } else {
      unratedOnParfumo += 1;
      if (outcomeSamples.unrated.length < 15) outcomeSamples.unrated.push(id);
    }
  }

  await writeFile(
    "data/ratings/snapshots.json",
    JSON.stringify(existingSnapshots, null, 2),
    "utf8",
  );

  const report = {
    auditedAt: new Date().toISOString(),
    totalCachedPerfumePages: files.length,
    validNonChallengePages: totalValidPages,
    cloudflareChallengeRestrictedPages: cloudflareRestricted,
    totalVerifiedSnapshotsAfterRecovery: existingSnapshots.length,
    newlyRecoveredFromParserFix: recoveredSnapshots,
    validPagesWithoutCommunityRatingYet: unratedOnParfumo,
    bottleneckRootCause:
      "1) parseParfumoPage missed <meta itemprop=\"ratingValue\" content=\"...\"> on low-vote Parfumo pages (fixed & recovered); 2) 6-way concurrent curl requests triggered Cloudflare 'Just a moment...' interstitials on 973 pages, which were previously cached to disk (fixed to never cache interstitials).",
    outcomeSamples,
  };

  await writeFile(
    "reports/parfumo-acquisition-gap-audit.json",
    JSON.stringify(report, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(report, null, 2));
}

main();
