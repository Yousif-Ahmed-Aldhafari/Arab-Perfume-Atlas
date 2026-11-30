import { readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string; nameEn: string; gender: string; concentration: string | null;
  bottleSizesMl: number[]; officialUrl: string | null; sources: string[];
  [key: string]: unknown;
};
type Snapshot = { fragranceId: string; sourcePlatform: string; sourceUrl: string; [key: string]: unknown };

const verifiedAt = "2026-11-30";
const corrections = [
  {
    id: "ajmal-ajmal-amber-santal-eau-de-perfume-100ml-long-lasting-scent-spray-perfume-gift-for-",
    expectedOld: "Ajmal Amber Santal Eau De Perfume 100ml Long Lasting Scent Spray Perfume Gift For Men Women Made In Dubai",
    nameEn: "Amber Santal", gender: "Unisex", concentration: "Eau de Parfum", sizes: [100],
    url: "https://en-ae.ajmal.com/ajmal-amber-santal-eau-de-perfume-100ml-long-lasting-scent-spray-perfume-gift-for-men-women-made-in-dubai",
    reason: "Official Ajmal product heading separates the canonical name from concentration, gender, size, and marketing copy.",
  },
  {
    id: "ajmal-ajmal-evoke-silver-edition-her-edp-75ml-long-lasting-scent-spray-citrus-perfume-gi",
    expectedOld: "Ajmal Evoke Silver Edition Her Edp 75ml Long Lasting Scent Spray Citrus Perfume Gift For Women Made In Dubai",
    nameEn: "Evoke Silver Edition Her", gender: "Women", concentration: "Eau de Parfum", sizes: [75],
    url: "https://en-ae.ajmal.com/ajmal-evoke-silver-edition-her-edp-75ml-long-lasting-scent-spray-citrus-perfume-gift-for-women-made-in-dubai",
    reason: "Official Ajmal product heading separates the canonical name from concentration, gender, size, and marketing copy.",
  },
  {
    id: "ajmal-ajmal-patchouli-wood-edp-100ml-long-lasting-scent-spray-woody-perfume-gift-for-man",
    expectedOld: "Ajmal Patchouli Wood Edp 100ml Long Lasting Scent Spray Woody Perfume Gift For Man And Women Made In Dubai",
    nameEn: "Patchouli Wood", gender: "Unisex", concentration: "Eau de Parfum", sizes: [100],
    url: "https://en-ae.ajmal.com/ajmal-patchouli-wood-edp-100ml-long-lasting-scent-spray-woody-perfume-gift-for-man-and-women-made-in-dubai",
    reason: "Official Ajmal product heading identifies Patchouli Wood; listing copy is structured into separate fields.",
  },
  {
    id: "ajmal-ajmal-rose-wood-edp-100ml-long-lasting-scent-spray-woody-perfume-gift-for-man-and-",
    expectedOld: "Ajmal Rose Wood Edp 100ml Long Lasting Scent Spray Woody Perfume Gift For Man And Women Made In Dubai",
    nameEn: "Rose Wood", gender: "Unisex", concentration: "Eau de Parfum", sizes: [100],
    url: "https://en-ae.ajmal.com/ajmal-rose-wood-edp-100ml-long-lasting-scent-spray-woody-perfume-gift-for-man-and-women-made-in-dubai",
    reason: "Official Ajmal product heading identifies Rose Wood; listing copy is structured into separate fields.",
  },
  {
    id: "ajmal-ajmal-hatkora-wood-eau-de-perfume-100ml-long-lasting-scent-spray-gift-for-man-and-",
    expectedOld: "Ajmal Hatkora Wood Eau De Perfume 100ml Long Lasting Scent Spray Gift For Man And Women Made In Dubai",
    nameEn: "Hatkora Wood", gender: "Unisex", concentration: "Eau de Parfum", sizes: [100],
    url: "https://en-ae.ajmal.com/ajmal-hatkora-wood-eau-de-perfume-100ml-long-lasting-scent-spray-gift-for-man-and-women-made-in-dubai",
    reason: "Official Ajmal catalog and product URL identify Hatkora Wood; listing copy is structured into separate fields.",
  },
] as const;

async function main() {
  const fragrances = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  const snapshots = JSON.parse(await readFile("data/ratings/snapshots.json", "utf8")) as Snapshot[];
  const reportRows: string[] = [];

  for (const correction of corrections) {
    const fragrance = fragrances.find((f) => f.id === correction.id);
    if (!fragrance) throw new Error(`Missing canonical record: ${correction.id}`);
    if (fragrance.nameEn !== correction.expectedOld && fragrance.nameEn !== correction.nameEn) {
      throw new Error(`Unexpected current name for ${correction.id}: ${fragrance.nameEn}`);
    }
    const previous = fragrance.nameEn;
    fragrance.nameEn = correction.nameEn;
    fragrance.gender = correction.gender;
    fragrance.concentration = correction.concentration;
    fragrance.bottleSizesMl = [...new Set([...fragrance.bottleSizesMl, ...correction.sizes])].sort((a, b) => a - b);
    fragrance.officialUrl = correction.url;
    if (!fragrance.sources.includes(correction.url)) fragrance.sources.push(correction.url);
    fragrance.officialNameEn = correction.nameEn;
    fragrance.originalRetailerTitle = correction.expectedOld;
    fragrance.nameAliases = [...new Set([...(Array.isArray(fragrance.nameAliases) ? fragrance.nameAliases as string[] : []), correction.expectedOld])];
    fragrance.nameVerification = { status: "verified-official", sourceUrl: correction.url, verifiedAt };
    if (previous !== correction.nameEn) {
      reportRows.push([correction.id, "Ajmal", previous, correction.nameEn, correction.reason, "Official Ajmal product heading and specifications", correction.url, verifiedAt]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    }
  }

  const ratingEvidence = [
    { fragranceId: corrections[0].id, sourceUrl: corrections[0].url, overallRating: 5, voteCount: 7, reviewCount: 7 },
    { fragranceId: corrections[1].id, sourceUrl: corrections[1].url, overallRating: 5, voteCount: 13, reviewCount: 13 },
  ];
  for (const evidence of ratingEvidence) {
    if (snapshots.some((s) => s.fragranceId === evidence.fragranceId && s.sourcePlatform === "Ajmal Official")) continue;
    snapshots.push({
      fragranceId: evidence.fragranceId, sourcePlatform: "Ajmal Official", sourceFragranceId: null,
      sourceUrl: evidence.sourceUrl, overallRating: evidence.overallRating, maximumRating: 5,
      normalizedRating: evidence.overallRating, voteCount: evidence.voteCount,
      reviewCount: evidence.reviewCount, scentRating: null, longevityRating: null,
      sillageRating: null, projectionRating: null, bottleRating: null, valueRating: null,
      popularityRank: null, collectionCount: null, wishlistCount: null, favoriteCount: null,
      trendScore: null, dataOrigin: "official-product-page", collectedAt: verifiedAt,
      verificationStatus: "verified-source",
    });
  }

  await writeFile("data/fragrances/fragrances.json", JSON.stringify(fragrances, null, 2), "utf8");
  await writeFile("data/ratings/snapshots.json", JSON.stringify(snapshots, null, 2), "utf8");
  await writeFile("reports/corrected-fragrance-names.csv", [
    "Fragrance ID,Brand,Previous Name,Corrected Name,Reason,Supporting Evidence,Source URL,Verification Date",
    ...reportRows,
  ].join("\n") + "\n", "utf8");
  console.log({ correctedNames: reportRows.length, officialRatingSnapshotsAdded: ratingEvidence.length });
}

main();
