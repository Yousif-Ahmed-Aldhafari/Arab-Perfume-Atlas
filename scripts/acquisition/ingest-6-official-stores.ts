import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type Brand = {
  id: string;
  nameEn: string;
  countryCode: string;
  totalFragrances: number;
};

type Fragrance = {
  id: string;
  brand: string;
  brandId: string;
  countryCode?: string;
  nameEn: string;
  nameAr: string | null;
  gender: "Men" | "Women" | "Unisex" | "Unknown";
  releaseYear: number | null;
  concentration: string | null;
  bottleSizesMl: number[];
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  notesMode?: string;
  mainAccords: string[];
  family: string | null;
  seasons: string[];
  occasions: string[];
  prices: unknown[];
  image: {
    localPath: string | null;
    sourceUrl: string | null;
    licenseStatus: string;
    verified: boolean;
  };
  officialUrl: string | null;
  sources: string[];
  similar: unknown[];
  alternatives: unknown[];
  verificationStatus: string;
  alternativeResearchStatus?: string;
  dataTier?: string;
};

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function extractSizesMl(text: string): number[] {
  const sizes = new Set<number>();
  for (const m of text.matchAll(/\b(\d{1,4})\s*ml\b/gi)) {
    const n = Number(m[1]);
    if (n >= 3 && n <= 1000) sizes.add(n);
  }
  return [...sizes].sort((a, b) => a - b);
}

function extractGender(text: string): "Men" | "Women" | "Unisex" | "Unknown" {
  const s = text.toLowerCase();
  if (/\bunisex\b|for men\s*(?:&|and)\s*women|for women and men|للجنسين/.test(s)) return "Unisex";
  const w = /\bpour femme\b|\bfor women\b|\bfor her\b|\bwomen'?s\b|\bfemme\b|\bwoman\b|\bladies\b|للنساء/.test(s);
  const m = /\bpour homme\b|\bfor men\b|\bfor him\b|\bmen'?s\b|\bhomme\b|\bman\b|للرجال/.test(s);
  if (w && m) return "Unisex";
  if (w) return "Women";
  if (m) return "Men";
  return "Unknown";
}

function parseNotesFlexible(text: string) {
  const splitList = (raw: string) =>
    raw
      .split(/,|،|•|\band\b|\|/i)
      .map((s) => s.replace(/[.();:]/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 36 && !/^\d+$/.test(s));

  const topM = text.match(
    /(?:Top(?:\s+Notes?)?|Opening(?:\s+Notes?)?|Head(?:\s+Notes?)?)\s*[:\-–]\s*([^\n.;]{3,160})/i,
  );
  const midM = text.match(
    /(?:Heart(?:\s+Notes?)?|Middle(?:\s+Notes?)?)\s*[:\-–]\s*([^\n.;]{3,160})/i,
  );
  const baseM = text.match(
    /(?:Base(?:\s+Notes?)?|Dry\s*Down(?:\s+Notes?)?)\s*[:\-–]\s*([^\n.;]{3,160})/i,
  );

  return {
    top: topM ? [...new Set(splitList(topM[1]))].slice(0, 8) : [],
    middle: midM ? [...new Set(splitList(midM[1]))].slice(0, 8) : [],
    base: baseM ? [...new Set(splitList(baseM[1]))].slice(0, 8) : [],
  };
}

async function fetchShopify(host: string) {
  const all: Record<string, unknown>[] = [];
  for (let page = 1; page <= 5; page += 1) {
    try {
      const { stdout } = await execFileAsync(
        "curl",
        ["-4", "-sL", "-m", "20", "-A", "Mozilla/5.0", `https://${host}/products.json?limit=100&page=${page}`],
        { maxBuffer: 15 * 1024 * 1024 },
      );
      if (!stdout.trim().startsWith("{")) break;
      const d = JSON.parse(stdout) as { products?: Record<string, unknown>[] };
      if (!d.products?.length) break;
      all.push(...d.products);
      if (d.products.length < 100) break;
    } catch {
      break;
    }
  }
  return all;
}

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as Brand[];
  const frags = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const existingIds = new Set(frags.map((f) => f.id));
  const existingKeys = new Set(frags.map((f) => `${f.brandId}::${norm(f.nameEn)}`));
  const today = new Date().toISOString().slice(0, 10);

  const targets: Array<[string, string, string]> = [
    ["volar", "volareperfumes.com", "AED"],
    ["mamlakat-al-oud", "www.mamlakat.com", "AED"],
    ["al-absar", "alabsar.ae", "AED"],
    ["hind-al-oud", "www.hind-aloud.com", "AED"],
    ["taif-al-emarat", "int.taifalemarat.com", "AED"],
    ["ramasat", "ramasat.com", "AED"],
  ];

  let added = 0;
  for (const [brandId, host, cur] of targets) {
    const brand = brandById.get(brandId);
    if (!brand) continue;
    const prods = await fetchShopify(host);
    console.log(`Official ${brandId} (${host}): ${prods.length} products`);

    for (const p of prods) {
      const title = String(p.title || "").trim();
      const handle = String(p.handle || "").toLowerCase();
      if (!title) continue;
      const key = `${brand.id}::${norm(title)}`;
      if (existingKeys.has(key)) continue;

      let id = `${brand.id}-${slugify(handle || title)}`.slice(0, 88);
      if (!id || existingIds.has(id)) {
        let s = 2;
        while (existingIds.has(`${id}-${s}`)) s += 1;
        id = `${id}-${s}`;
      }

      const body = stripHtml(String(p.body_html || ""));
      const tags = Array.isArray(p.tags) ? p.tags.map(String) : [];
      const variants = (p.variants as Record<string, unknown>[]) || [];
      const prices = variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n) && n > 0);
      const priceMin = prices.length ? Math.min(...prices) : null;
      const images = (p.images as Record<string, unknown>[]) || [];
      const imageUrl = images[0]?.src ? String(images[0].src) : null;
      const permalink = `https://${host}/products/${handle}`;
      const combined = `${title} ${body} ${tags.join(" ")}`;
      const parsedNotes = parseNotesFlexible(body);
      const hasNotes = parsedNotes.top.length || parsedNotes.middle.length || parsedNotes.base.length;

      frags.push({
        id,
        brand: brand.nameEn,
        brandId: brand.id,
        countryCode: brand.countryCode,
        nameEn: title,
        nameAr: null,
        gender: extractGender(combined),
        releaseYear: null,
        concentration: /\bextrait\b/i.test(combined)
          ? "Extrait de Parfum"
          : /\bedp\b|eau de parfum/i.test(combined)
            ? "Eau de Parfum"
            : /\bedt\b|eau de toilette/i.test(combined)
              ? "Eau de Toilette"
              : null,
        bottleSizesMl: extractSizesMl(combined),
        descriptionEn: body ? body.slice(0, 600) : null,
        descriptionAr: null,
        notes: parsedNotes,
        notesMode: hasNotes ? "pyramid" : "none",
        mainAccords: [],
        family: null,
        seasons: [],
        occasions: [],
        prices:
          priceMin !== null
            ? [
                {
                  amount: priceMin,
                  min: priceMin,
                  max: Math.max(...prices),
                  currency: cur,
                  region: "UAE",
                  sizeMl: extractSizesMl(combined)[0] ?? null,
                  type: "verified-retailer",
                  sourceUrl: permalink,
                  verifiedAt: today,
                },
              ]
            : [],
        image: {
          localPath: null,
          sourceUrl: imageUrl,
          licenseStatus: imageUrl ? "official-cdn" : "unavailable",
          verified: Boolean(imageUrl),
        },
        officialUrl: permalink,
        sources: [permalink],
        similar: [],
        alternatives: [],
        verificationStatus: "verified-official",
        alternativeResearchStatus: "pending-research",
        dataTier: "expanded-verified",
      });
      existingIds.add(id);
      existingKeys.add(key);
      added += 1;
    }
  }

  // Also run flexible notes extractor on existing fragrances missing notes pyramid!
  let extraNotesPyramids = 0;
  for (const f of frags) {
    if (f.notesMode === "pyramid" || !f.descriptionEn || f.dataTier === "core-validated") continue;
    const pn = parseNotesFlexible(f.descriptionEn);
    if (pn.top.length || pn.middle.length || pn.base.length) {
      f.notes = pn;
      f.notesMode = "pyramid";
      extraNotesPyramids += 1;
    }
  }

  const countByBrand = new Map<string, number>();
  for (const f of frags) {
    countByBrand.set(f.brandId, (countByBrand.get(f.brandId) || 0) + 1);
  }
  for (const b of brands) b.totalFragrances = countByBrand.get(b.id) || 0;

  await writeFile("data/brands/brands.json", JSON.stringify(brands, null, 2), "utf8");
  await writeFile("data/fragrances/fragrances.json", JSON.stringify(frags, null, 2), "utf8");

  console.log({
    addedFrom6OfficialStores: added,
    extraNotesPyramids,
    totalFragrances: frags.length,
    totalNotesPyramids: frags.filter((f) => f.notesMode === "pyramid").length,
  });
}

main();
