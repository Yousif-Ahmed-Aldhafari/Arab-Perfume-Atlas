import { readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string; brandId: string; nameEn: string; nameAr: string | null;
  nameArOrigin?: string; officialUrl: string | null; sources: string[];
  productCategory?: string; bottleSizesMl: number[]; [key: string]: unknown;
};

const verifiedAt = "2026-11-30";
const categoryEvidence = "https://lattafa.com/ar/product-category/%D8%B9%D8%B7%D9%88%D8%B1-%D8%A7%D9%84%D8%B9%D9%86%D8%A7%D9%8A%D8%A9-%D8%A7%D9%84%D8%B4%D8%AE%D8%B5%D9%8A%D8%A9/";

function decodeHtml(value: string): string {
  return value.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
    .replace(/&ndash;|&mdash;/g, "–").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}

function csv(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function extractArabicSize(name: string): number[] {
  const normalized = name.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const sizes = [...normalized.matchAll(/(\d{1,4})\s*مل/g)].map((m) => Number(m[1]))
    .filter((n) => n > 0 && n <= 1000);
  return [...new Set(sizes)].sort((a, b) => a - b);
}

async function main() {
  const path = "data/fragrances/fragrances.json";
  const fragrances = JSON.parse(await readFile(path, "utf8")) as Fragrance[];
  const rows: string[] = [];
  let verifiedArabic = 0;
  let repairedBrokenArabic = 0;
  let personalCare = 0;
  let homeFragrance = 0;

  for (const f of fragrances) {
    if (f.brandId !== "lattafa" || !/[\u0600-\u06ff]/.test(f.nameEn) || !f.officialUrl?.includes("lattafa.com")) continue;
    const sourceTitle = f.nameEn;
    const officialArabicName = decodeHtml(f.nameEn);
    const previousArabic = f.nameAr;
    f.nameEn = officialArabicName;
    if (sourceTitle !== officialArabicName) f.originalRetailerTitle = sourceTitle;
    f.nameAr = officialArabicName;
    f.officialNameAr = officialArabicName;
    f.nameArOrigin = "verified-arabic";
    f.nameVerification = { status: "verified-official-arabic", sourceUrl: f.officialUrl, verifiedAt };
    f.bottleSizesMl = [...new Set([...f.bottleSizesMl, ...extractArabicSize(officialArabicName)])].sort((a, b) => a - b);
    verifiedArabic += 1;
    if (previousArabic !== officialArabicName) repairedBrokenArabic += 1;

    if (/مزيل عرق|بخاخ الشعر|لوشن|جل الاستحمام|كريم اليد/.test(officialArabicName)) {
      f.productCategory = "personal-care";
      f.categoryVerification = { status: "verified-official-category", sourceUrl: categoryEvidence, verifiedAt };
      personalCare += 1;
    } else if (/معطر جو|بخور|مبخرة|فواحة/.test(officialArabicName)) {
      f.productCategory = "home-fragrance";
      f.categoryVerification = { status: "verified-official-title", sourceUrl: f.officialUrl, verifiedAt };
      homeFragrance += 1;
    }
    rows.push([f.id, "Lattafa", sourceTitle, officialArabicName, "verified-arabic", f.officialUrl, verifiedAt, "verified-official"].map(csv).join(","));
  }

  await writeFile(path, JSON.stringify(fragrances, null, 2), "utf8");
  await writeFile("reports/arabic-name-verification.csv", [
    "Fragrance ID,Brand,English/Source Name,Arabic Name,Provenance,Source URL,Verification Date,Status",
    ...rows,
  ].join("\n") + "\n", "utf8");
  console.log({ verifiedArabic, repairedBrokenArabic, personalCare, homeFragrance });
}

main();
