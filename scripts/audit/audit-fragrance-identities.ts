import { mkdir, readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string; brand: string; brandId: string; nameEn: string; nameAr: string | null;
  gender: string; releaseYear: number | null; concentration: string | null;
  bottleSizesMl: number[]; descriptionEn: string | null; descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] }; mainAccords: string[];
  family: string | null; seasons: string[]; occasions: string[]; prices: unknown[];
  image: { localPath: string | null; sourceUrl: string | null; verified: boolean };
  officialUrl: string | null; sources: string[]; similar: unknown[];
  verificationStatus: string; productCategory?: string; nameArOrigin?: string;
  identityResolution?: { status: string; evidence?: string; verifiedAt?: string; reason?: string };
};
type Reference = { id: string; nameEn: string; [key: string]: unknown };

const SIZE = /\b\d+(?:\.\d+)?\s*(?:ml|g|gm|oz|fl\.?\s*oz)\b/i;
const PROMO = /\b(?:buy|shop|original|long[ -]?lasting|free shipping|gift for|online exclusive|best price|copy of|made in dubai)\b/i;
const HTML = /&(?:amp|quot|#\d+|#x[\da-f]+|[a-z]+);|<[^>]+>/i;
const PRODUCT = /\b(?:gift\s*set|discovery\s*set|bundle|duo\s*pack|body lotion|shower gel|air freshener|deodorant|deo\b|hair mist|perfume mist|all over spray|roll[ -]?on|candle|diffuser)\b/i;
const PLACEHOLDER = /^(?:unknown|n\/?a|not (?:set|available)|unverified)?$/i;

function csv(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function normalizeUrl(value: string): string {
  try {
    const url = new URL(value.replace(/&amp;/g, "&"));
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(?:utm_|variant$|currency$|country$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString().replace(/\/$/, "").toLowerCase();
  } catch {
    return value.trim().replace(/\/$/, "").toLowerCase();
  }
}

function isProductSpecificSource(url: string): boolean {
  return !/(?:sitemap|\/collections?(?:\/|$)|\/product-category\/|\/category\/)/i.test(url);
}

function decodeHtml(value: string): string {
  return value.replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
    .replace(/&ndash;|&mdash;/g, "–").replace(/&nbsp;/g, " ");
}

function normalizedIdentity(value: string): string {
  return decodeHtml(value).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(SIZE, " ")
    .replace(/\b(?:eau de parfum|eau de toilette|extrait de parfum|parfum|edp|edt|spray)\b/gi, " ")
    .replace(/\b(?:for men|for women|for him|for her|unisex)\b/gi, " ")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ").trim();
}

function reasons(f: Fragrance): string[] {
  const out: string[] = [];
  if (HTML.test(f.nameEn)) out.push("html-entity-or-markup");
  if (SIZE.test(f.nameEn)) out.push("size-in-name");
  if (PROMO.test(f.nameEn)) out.push("promotional-or-seo-title");
  if (PRODUCT.test(f.nameEn)) out.push("ancillary-product-or-bundle-title");
  if (f.nameEn.length > 90) out.push("excessive-title-length");
  if (f.nameEn === f.nameEn.toUpperCase() && /[A-Z]/.test(f.nameEn) && f.nameEn.length > 12) out.push("all-caps-retailer-title");
  if (normalizedIdentity(f.nameEn) === normalizedIdentity(f.brand)) out.push("brand-or-store-name-used-as-fragrance");
  if (/^(?:shop|test|newtest|home|perfumes?|products?|collection)$/i.test(f.nameEn.trim())) out.push("non-product-placeholder");
  return out;
}

function missingFields(f: Fragrance): string[] {
  const values: Array<[string, unknown]> = [
    ["nameAr", f.nameAr], ["releaseYear", f.releaseYear], ["concentration", f.concentration],
    ["bottleSizesMl", f.bottleSizesMl], ["descriptionEn", f.descriptionEn],
    ["descriptionAr", f.descriptionAr], ["notes", [...f.notes.top, ...f.notes.middle, ...f.notes.base]],
    ["mainAccords", f.mainAccords], ["family", f.family], ["seasons", f.seasons],
    ["occasions", f.occasions], ["prices", f.prices], ["officialUrl", f.officialUrl],
    ["sources", f.sources], ["similar", f.similar],
  ];
  return values.filter(([, value]) => value === null || value === undefined ||
    (typeof value === "string" && PLACEHOLDER.test(value.trim())) ||
    (Array.isArray(value) && value.length === 0)).map(([field]) => field);
}

async function main() {
  const fragrances = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  const references = JSON.parse(await readFile("data/reference-fragrances/references.json", "utf8")) as Reference[];
  const suspicious = fragrances.map((f) => ({ f, reasons: reasons(f) })).filter((x) => x.reasons.length > 0);

  const sourceGroups = new Map<string, Fragrance[]>();
  for (const f of fragrances) {
    for (const raw of new Set([f.officialUrl, ...f.sources].filter((x): x is string => Boolean(x)))) {
      const url = normalizeUrl(raw);
      if (!/^https?:/.test(url) || !isProductSpecificSource(url)) continue;
      const group = sourceGroups.get(url) ?? [];
      group.push(f); sourceGroups.set(url, group);
    }
  }
  const exactSourceCollisions = [...sourceGroups].map(([sourceUrl, group]) => ({
    sourceUrl, records: [...new Map(group.map((f) => [f.id, f])).values()],
  })).filter((x) => x.records.length > 1);

  const identityGroups = new Map<string, Fragrance[]>();
  for (const f of fragrances) {
    const key = `${f.brandId}::${normalizedIdentity(f.nameEn)}`;
    if (key.endsWith("::")) continue;
    const group = identityGroups.get(key) ?? []; group.push(f); identityGroups.set(key, group);
  }
  const repeatedIdentities = [...identityGroups].filter(([, group]) => group.length > 1);
  const reviewedDistinct = repeatedIdentities.filter(([, group]) => group.every((f) => f.identityResolution?.status === "verified-distinct-variant"))
    .map(([identityKey, records]) => ({ identityKey, status: "verified-distinct-variants", records: records.map((f) => ({ id: f.id, nameEn: f.nameEn, evidence: f.identityResolution?.evidence, reason: f.identityResolution?.reason })) }));
  const duplicateCandidates = repeatedIdentities.filter(([, group]) => !group.every((f) => f.identityResolution?.status === "verified-distinct-variant"))
    .map(([identityKey, records]) => ({ identityKey, confidence: "candidate-needs-evidence", records: records.map((f) => ({ id: f.id, nameEn: f.nameEn, officialUrl: f.officialUrl, concentration: f.concentration, sizes: f.bottleSizesMl })) }));

  const missingRows = fragrances.flatMap((f) => missingFields(f).map((field) => ({
    fragranceId: f.id, brand: f.brand, name: f.nameEn, field,
    status: "pending-research", sourceCount: f.sources.length,
  })));
  const byReason = Object.fromEntries([...new Set(suspicious.flatMap((x) => x.reasons))].sort()
    .map((reason) => [reason, suspicious.filter((x) => x.reasons.includes(reason)).length]));
  const byField = Object.fromEntries([...new Set(missingRows.map((x) => x.field))].sort()
    .map((field) => [field, missingRows.filter((x) => x.field === field).length]));

  await mkdir("reports", { recursive: true });
  await Promise.all([
    writeFile("reports/fragrance-name-audit.json", JSON.stringify({ generatedAt: new Date().toISOString(), totalFragrances: fragrances.length, totalReferences: references.length, inspected: fragrances.length + references.length, suspiciousFragrances: suspicious.length, reasonCounts: byReason, exactSourceCollisionGroups: exactSourceCollisions.length, normalizedDuplicateCandidateGroups: duplicateCandidates.length }, null, 2) + "\n"),
    writeFile("reports/suspicious-fragrance-names.csv", ["Fragrance ID,Brand,Current Name,Reasons,Official URL,Status", ...suspicious.map(({ f, reasons: why }) => [f.id, f.brand, f.nameEn, why.join("|"), f.officialUrl, "pending-research"].map(csv).join(","))].join("\n") + "\n"),
    writeFile("reports/duplicate-fragrance-audit.json", JSON.stringify({ generatedAt: new Date().toISOString(), exactSourceCollisions: exactSourceCollisions.map((x) => ({ sourceUrl: x.sourceUrl, records: x.records.map((f) => ({ id: f.id, nameEn: f.nameEn, productCategory: f.productCategory })) })), normalizedIdentityCandidates: duplicateCandidates, reviewedDistinctIdentityGroups: reviewedDistinct }, null, 2) + "\n"),
    writeFile("reports/fragrance-identity-conflicts.json", JSON.stringify({ generatedAt: new Date().toISOString(), conflicts: exactSourceCollisions.map((x) => ({ type: "multiple-canonical-records-share-product-source", sourceUrl: x.sourceUrl, status: "pending-investigation", fragranceIds: x.records.map((f) => f.id), names: x.records.map((f) => f.nameEn) })) }, null, 2) + "\n"),
    writeFile("reports/missing-field-inventory.csv", ["Fragrance ID,Brand,Name,Field,Status,Existing Source Count", ...missingRows.map((r) => [r.fragranceId, r.brand, r.name, r.field, r.status, r.sourceCount].map(csv).join(","))].join("\n") + "\n"),
    writeFile("reports/field-provenance-audit.json", JSON.stringify({ generatedAt: new Date().toISOString(), missingApplicableFieldInstances: missingRows.length, missingByField: byField, recordsWithoutAnySource: fragrances.filter((f) => f.sources.length === 0).length, recordsWithVerifiedArabicOrigin: fragrances.filter((f) => f.nameArOrigin === "verified-arabic").length, recordsWithTransliteratedArabicOrigin: fragrances.filter((f) => f.nameArOrigin === "transliterated-from-en").length }, null, 2) + "\n"),
    writeFile("reports/external-source-discovery.json", JSON.stringify({ generatedAt: new Date().toISOString(), sources: [
      { domain: "lattafa.com", type: "official-manufacturer", access: "public", languages: ["English", "Arabic"], fieldsObserved: ["canonical name", "size", "gender", "notes", "release year", "official customer rating", "review count"] },
      { domain: "en-ae.ajmal.com", type: "official-manufacturer-store", access: "public", languages: ["English", "Arabic"], fieldsObserved: ["canonical name", "concentration", "gender", "size", "notes", "performance", "rating"] },
      { domain: "uk.ajmal.com", type: "official-regional-store", access: "public", languages: ["English"], fieldsObserved: ["canonical name", "size", "description", "manufacturer", "country", "review count"] }
    ] }, null, 2) + "\n"),
  ]);
  console.log(JSON.stringify({ inspected: fragrances.length + references.length, suspicious: suspicious.length, exactSourceCollisions: exactSourceCollisions.length, duplicateCandidates: duplicateCandidates.length, missingFieldInstances: missingRows.length, missingByField: byField }, null, 2));
}

main();
