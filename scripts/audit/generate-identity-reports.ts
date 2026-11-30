import { mkdir, readFile, writeFile } from "node:fs/promises";

type Price = { sourceUrl?: string | null; verifiedAt?: string | null; sizeMl?: number | null };
type Fragrance = {
  id: string;
  brand: string;
  nameEn: string;
  nameAr: string | null;
  nameArOrigin?: string;
  gender: string;
  concentration: string | null;
  bottleSizesMl?: number[];
  releaseYear: number | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  notesMode?: string;
  mainAccords: string[];
  family: string | null;
  seasons: string[];
  occasions: string[];
  prices: Price[];
  image: { localPath: string | null; sourceUrl: string | null; verified: boolean; licenseStatus: string };
  officialUrl: string | null;
  sources: string[];
  similar: unknown[];
  alternativeResearchStatus?: string;
  verificationStatus?: string;
  productCategory?: string;
};

type Finding = {
  id: string;
  brand: string;
  nameEn: string;
  nameAr: string | null;
  severity: "high" | "medium" | "low";
  codes: string[];
  evidence: string[];
  status: "requires-individual-research";
};

const generatedAt = new Date().toISOString();
const csv = (value: unknown) => {
  const raw = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
};

const normalizeIdentity = (value: string, brand: string) =>
  value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/&(?:amp|quot|#39);/gi, " ")
    .replace(new RegExp(brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ")
    .replace(/\b(?:eau de parfum|eau de toilette|edp|edt|unisex|for men|for women|pour homme|pour femme|original|perfume|spray)\b/gi, " ")
    .replace(/\b\d+(?:\.\d+)?\s*(?:ml|oz|fl\.?\s*oz)\b/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function nameFinding(f: Fragrance): Finding | null {
  const codes: string[] = [];
  const evidence: string[] = [];
  const name = f.nameEn || "";
  const ar = f.nameAr || "";

  const add = (code: string, reason: string) => { codes.push(code); evidence.push(reason); };
  if (name !== name.trim()) add("outer-whitespace", "English name has leading or trailing whitespace.");
  if (/&(?:amp|quot|apos|#\d+);/i.test(name)) add("html-entity", "English name contains an HTML entity.");
  if (/\b\d+(?:\.\d+)?\s*(?:ml|oz|fl\.?\s*oz)\b/i.test(name)) add("size-in-name", "Bottle size appears in the canonical English name.");
  if (/\b(?:unisex|for men|for women|pour homme|pour femme)\b/i.test(name)) add("gender-in-name", "A gender label appears in the canonical English name.");
  if (/\b(?:eau de parfum|eau de toilette|edp|edt|extrait de parfum)\b/i.test(name)) add("concentration-in-name", "Concentration appears in the canonical English name.");
  if (/\b(?:original|long lasting|free shipping|sale|new arrival|authentic)\b/i.test(name)) add("marketing-in-name", "Retailer marketing language appears in the canonical name.");
  if (f.productCategory === "fragrance" && /\b(?:deo(?:dorant)?|body\s+(?:lotion|spray|mist)|shower\s+gel|hair\s+mist)\b/i.test(name)) add("scope-category-conflict", "Record is categorized as fragrance but its name identifies a deodorant, body, shower, or hair product.");
  if (/^(?:sku[-_ ]?)?[a-z]*\d{4,}$/i.test(name.trim())) add("sku-like-name", "Name resembles a SKU or numeric product identifier.");
  const tokens = name.toLocaleLowerCase("en").match(/[\p{L}\p{N}]+/gu) || [];
  if (tokens.some((token, index) => token.length >= 3 && token === tokens[index - 1])) add("repeated-word", "Canonical name contains an adjacent repeated word.");
  if (name.length > 100) add("excessive-length", "Canonical name exceeds 100 characters and may be a retailer title.");
  if (/^\d+(?:\.\d+)?$/.test(ar.trim())) add("numeric-arabic-name", "Arabic name contains only a number.");
  if (ar && !/[\p{Script=Arabic}]/u.test(ar)) add("non-arabic-arabic-name", "Arabic name has no Arabic-script characters.");
  if (/\d+\s*(?:مل|ml)\b/i.test(ar)) add("size-in-arabic-name", "Bottle size appears in the Arabic name.");

  if (!codes.length) return null;
  const severity = codes.some((x) => ["sku-like-name", "numeric-arabic-name", "marketing-in-name", "scope-category-conflict"].includes(x))
    ? "high"
    : codes.some((x) => ["size-in-name", "gender-in-name", "concentration-in-name", "html-entity"].includes(x))
      ? "medium"
      : "low";
  return { id: f.id, brand: f.brand, nameEn: f.nameEn, nameAr: f.nameAr, severity, codes, evidence, status: "requires-individual-research" };
}

function missingFields(f: Fragrance): string[] {
  const missing: string[] = [];
  if (!f.nameEn?.trim()) missing.push("nameEn");
  if (!f.nameAr?.trim()) missing.push("nameAr");
  if (f.gender === "Unknown") missing.push("gender");
  if (!f.concentration) missing.push("concentration");
  if (!f.bottleSizesMl?.length) missing.push("bottleSizesMl");
  if (!f.releaseYear) missing.push("releaseYear");
  if (!f.descriptionEn) missing.push("descriptionEn");
  if (!f.descriptionAr) missing.push("descriptionAr");
  if (!(f.notes.top.length || f.notes.middle.length || f.notes.base.length)) missing.push("notes");
  if (!f.mainAccords.length) missing.push("mainAccords");
  if (!f.family) missing.push("family");
  if (!f.seasons.length) missing.push("seasons");
  if (!f.occasions.length) missing.push("occasions");
  if (!f.prices.length) missing.push("prices");
  if (!(f.image.localPath || f.image.sourceUrl)) missing.push("image");
  if (!f.officialUrl) missing.push("officialUrl");
  if (!f.sources.length) missing.push("sources");
  if (!f.alternativeResearchStatus || f.alternativeResearchStatus === "pending-research") missing.push("alternativeResearch");
  return missing;
}

async function main() {
  const fragrances = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  await mkdir("reports", { recursive: true });

  const findings = fragrances.map(nameFinding).filter((x): x is Finding => Boolean(x));
  const severityCounts = findings.reduce<Record<string, number>>((a, x) => ((a[x.severity] = (a[x.severity] || 0) + 1), a), {});
  const codeCounts = findings.flatMap((x) => x.codes).reduce<Record<string, number>>((a, x) => ((a[x] = (a[x] || 0) + 1), a), {});

  await writeFile("reports/fragrance-name-audit.json", JSON.stringify({
    generatedAt,
    methodology: "Deterministic anomaly detection only. A finding is a research lead, not proof that a real-world fragrance identity is wrong.",
    totalFragrances: fragrances.length,
    audited: fragrances.length,
    suspicious: findings.length,
    severityCounts,
    codeCounts,
    findings,
  }, null, 2));

  await writeFile("reports/suspicious-fragrance-names.csv", [
    "Fragrance ID,Brand,English Name,Arabic Name,Severity,Finding Codes,Evidence,Status",
    ...findings.map((f) => [f.id, f.brand, f.nameEn, f.nameAr, f.severity, f.codes.join(";"), f.evidence.join(" "), f.status].map(csv).join(",")),
  ].join("\n"));

  await writeFile("reports/corrected-fragrance-names.csv", "Fragrance ID,Brand,Previous Name,Corrected Name,Reason,Supporting Evidence,Source URL,Verification Date\n");

  await writeFile("reports/arabic-name-verification.csv", [
    "Fragrance ID,Brand,English Name,Arabic Name,Origin,Verification Status,Research Status",
    ...fragrances.map((f) => [f.id, f.brand, f.nameEn, f.nameAr, f.nameArOrigin || "unclassified", f.verificationStatus || "unclassified", f.nameAr ? "recorded-needs-source-audit" : "missing-research-required"].map(csv).join(",")),
  ].join("\n"));

  const groups = new Map<string, Fragrance[]>();
  for (const f of fragrances) {
    const normalized = normalizeIdentity(f.nameEn, f.brand);
    if (!normalized) continue;
    const key = `${f.brand.toLocaleLowerCase("en")}::${normalized}`;
    groups.set(key, [...(groups.get(key) || []), f]);
  }
  const duplicateCandidates = [...groups.entries()].filter(([, rows]) => rows.length > 1).map(([key, rows]) => ({
    key,
    status: "candidate-requires-individual-evidence",
    records: rows.map((x) => ({ id: x.id, brand: x.brand, nameEn: x.nameEn, nameAr: x.nameAr, concentration: x.concentration, sizes: x.bottleSizesMl || [], sources: x.sources })),
  }));
  await writeFile("reports/duplicate-fragrance-audit.json", JSON.stringify({ generatedAt, methodology: "Brand plus normalized retailer-title-stripped name. Candidates are not automatically merged.", candidates: duplicateCandidates }, null, 2));
  await writeFile("reports/merged-fragrances.json", JSON.stringify({ generatedAt, merges: [], note: "No merge is recorded without individually verified identity evidence and a migration plan for dependent data." }, null, 2));

  await writeFile("reports/fragrance-identity-conflicts.json", JSON.stringify({
    generatedAt,
    conflicts: findings.filter((x) => x.severity === "high"),
    note: "High-severity deterministic conflicts remain unresolved until source and packaging research confirms the canonical identity.",
  }, null, 2));

  const inventory = fragrances.map((f) => ({ f, missing: missingFields(f) })).filter((x) => x.missing.length);
  await writeFile("reports/missing-field-inventory.csv", [
    "Fragrance ID,Brand,English Name,Missing Field Count,Missing Fields,Source Count,Research Status",
    ...inventory.map(({ f, missing }) => [f.id, f.brand, f.nameEn, missing.length, missing.join(";"), f.sources.length, "actionable-research-backlog"].map(csv).join(",")),
  ].join("\n"));

  const domains = new Map<string, { count: number; officialCount: number; sampleUrls: string[] }>();
  for (const f of fragrances) {
    for (const url of [...new Set([f.officialUrl, ...f.sources, ...f.prices.map((p) => p.sourceUrl)].filter((x): x is string => Boolean(x)))]) {
      try {
        const domain = new URL(url).hostname.replace(/^www\./, "");
        const row = domains.get(domain) || { count: 0, officialCount: 0, sampleUrls: [] };
        row.count += 1;
        if (url === f.officialUrl) row.officialCount += 1;
        if (row.sampleUrls.length < 3) row.sampleUrls.push(url);
        domains.set(domain, row);
      } catch { /* invalid URLs belong to database validation */ }
    }
  }
  await writeFile("reports/external-source-discovery.json", JSON.stringify({
    generatedAt,
    methodology: "Inventory of source domains already present in canonical records; it does not assert authorization beyond recorded provenance.",
    domains: [...domains.entries()].map(([domain, value]) => ({ domain, ...value })).sort((a, b) => b.count - a.count),
  }, null, 2));

  const provenanceRows = fragrances.map((f) => ({
    id: f.id,
    sourceCount: f.sources.length,
    hasOfficialUrl: Boolean(f.officialUrl),
    imageProvenance: Boolean(f.image.sourceUrl),
    priceProvenance: f.prices.some((p) => Boolean(p.sourceUrl)),
    verificationStatus: f.verificationStatus || "unclassified",
  }));
  await writeFile("reports/field-provenance-audit.json", JSON.stringify({
    generatedAt,
    total: fragrances.length,
    coverage: {
      withAnySource: provenanceRows.filter((x) => x.sourceCount > 0).length,
      withOfficialUrl: provenanceRows.filter((x) => x.hasOfficialUrl).length,
      withImageSource: provenanceRows.filter((x) => x.imageProvenance).length,
      withPriceSource: provenanceRows.filter((x) => x.priceProvenance).length,
    },
    records: provenanceRows,
  }, null, 2));

  console.log(JSON.stringify({ fragrances: fragrances.length, suspicious: findings.length, duplicateCandidates: duplicateCandidates.length, missingInventory: inventory.length, sourceDomains: domains.size }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
