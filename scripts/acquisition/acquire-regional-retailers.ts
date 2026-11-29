import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Brand = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  officialUrl: string | null;
  totalFragrances: number;
};

type Fragrance = {
  id: string;
  brand: string;
  brandId: string;
  countryCode?: string;
  nameEn: string;
  nameAr: string | null;
  nameArOrigin?: string;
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
  [k: string]: unknown;
};

const NOTE_TO_AR: [RegExp, string][] = [
  [/\b(?:oud|oudh|agarwood)\b/i, "عود"],
  [/\bvanilla\b/i, "فانيليا"],
  [/\bamber(?:gris)?\b/i, "عنبر"],
  [/\bmusk\b/i, "مسك"],
  [/\brose\b/i, "ورد"],
  [/\bsaffron\b/i, "زعفران"],
  [/\bleather\b|\bsuede\b/i, "جلد"],
  [/\btobacco\b/i, "تبغ"],
  [/\bcoffee\b|\bmocca\b|\bespresso\b/i, "قهوة"],
  [/\bcinnamon\b/i, "قرفة"],
  [/\bincense\b|\bfrankincense\b|\bolibanum\b|\bbakhoor\b/i, "بخور"],
  [/\bbergamot\b/i, "برغموت"],
  [/\bcitrus\b|\blemon\b|\blime\b|\bmandarin\b|\borange\b|\bgrapefruit\b/i, "حمضيات"],
  [/\bsandalwood\b/i, "خشب الصندل"],
  [/\bpatchouli\b/i, "باتشولي"],
  [/\bjasmine\b/i, "ياسمين"],
  [/\blavender\b/i, "لافندر"],
  [/\bcedar(?:wood)?\b/i, "خشب الأرز"],
  [/\bwood(?:s|y)?\b/i, "أخشاب"],
  [/\bspic(?:y|es)\b|\bcardamom\b|\bpepper\b|\bclove\b/i, "توابل"],
  [/\bfresh\b|\bozone\b|\bmarine\b|\baquatic\b/i, "منعش"],
  [/\bfloral\b|\bgardenia\b|\bmagnolia\b|\bpeony\b|\btuberose\b|\bneroli\b/i, "زهور"],
  [/\bsweet\b|\bcaramel\b|\bpraline\b|\bhoney\b|\btoffee\b/i, "حلو"],
  [/\bfruit(?:y|s)?\b|\bapple\b|\bpear\b|\bpeach\b|\bpineapple\b|\bmango\b|\bcherry\b/i, "فاكهي"],
  [/\bvetiver\b/i, "فيتيفر"],
  [/\btonka(?:\s*bean)?\b/i, "تونكا"],
];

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

function extractAccords(text: string): string[] {
  const out: string[] = [];
  for (const [re, ar] of NOTE_TO_AR) {
    if (re.test(text) && !out.includes(ar)) {
      out.push(ar);
      if (out.length >= 6) break;
    }
  }
  return out;
}

function extractSizesMl(text: string): number[] {
  const sizes = new Set<number>();
  for (const m of text.matchAll(/\b(\d{1,4})\s*ml\b/gi)) {
    const n = Number(m[1]);
    if (n >= 3 && n <= 1000) sizes.add(n);
  }
  return [...sizes].sort((a, b) => a - b);
}

async function fetchShopifyRetailer(host: string, currency: string) {
  const cachePath = `.cache/stores/retailer_${host}.json`;
  try {
    const cached = JSON.parse(await readFile(cachePath, "utf8")) as Record<string, unknown>[];
    if (cached.length > 0) return cached;
  } catch {
    // fetch fresh
  }

  const all: Record<string, unknown>[] = [];
  for (let page = 1; page <= 12; page += 1) {
    await sleep(300);
    try {
      const { stdout } = await execFileAsync(
        "curl",
        [
          "-4",
          "-sL",
          "-m",
          "15",
          "-A",
          "Mozilla/5.0",
          `https://${host}/products.json?limit=250&page=${page}`,
        ],
        { maxBuffer: 25 * 1024 * 1024 },
      );
      if (!stdout.trim().startsWith("{")) break;
      const data = JSON.parse(stdout) as { products?: Record<string, unknown>[] };
      if (!data.products?.length) break;
      for (const p of data.products) {
        all.push({ ...p, _host: host, _currency: currency });
      }
      if (data.products.length < 250) break;
    } catch {
      break;
    }
  }

  await mkdir(".cache/stores", { recursive: true });
  await writeFile(cachePath, JSON.stringify(all), "utf8");
  return all;
}

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as Brand[];
  const frags = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];

  // 1. Update newly discovered official brand URLs
  const discoveredUrls: Record<string, string> = {
    volare: "https://volareperfumes.com",
    "mamlakat-al-oud": "https://www.mamlakat.com",
    "al-absar": "https://alabsar.ae",
    "dar-al-teeb": "https://daralteeb.com.kw",
    "sedra-perfumes": "https://www.sedraperfumes.com",
    "hind-al-oud": "https://www.hind-aloud.com",
    "taif-al-emarat": "https://int.taifalemarat.com",
    ramasat: "https://ramasat.com",
  };
  for (const b of brands) {
    if (!b.officialUrl && discoveredUrls[b.id]) {
      b.officialUrl = discoveredUrls[b.id];
    }
  }

  // Build brand matcher by normalized name & aliases
  const brandByNorm = new Map<string, Brand>();
  for (const b of brands) {
    brandByNorm.set(norm(b.nameEn), b);
    brandByNorm.set(norm(b.id.replace(/-/g, " ")), b);
  }

  function matchBrand(vendor: string, title: string): Brand | null {
    const vn = norm(vendor);
    if (vn && brandByNorm.has(vn)) return brandByNorm.get(vn)!;
    for (const b of brands) {
      const bn = norm(b.nameEn);
      if (bn.length >= 4 && (vn.includes(bn) || norm(title).startsWith(bn + " "))) {
        return b;
      }
    }
    return null;
  }

  const existingIds = new Set(frags.map((f) => f.id));
  const existingMap = new Map<string, Fragrance>();
  for (const f of frags) {
    existingMap.set(`${f.brandId}::${norm(f.nameEn)}`, f);
  }

  const retailers: Array<[string, string]> = [
    ["intenseoud.com", "USD"],
    ["tripletraders.com", "USD"],
    ["www.vperfumes.com", "AED"],
    ["samawa.ae", "AED"],
  ];

  let added = 0;
  let enrichedExisting = 0;
  const today = new Date().toISOString().slice(0, 10);

  for (const [host, cur] of retailers) {
    const products = await fetchShopifyRetailer(host, cur);
    console.log(`Retailer ${host}: ${products.length} products`);

    for (const p of products) {
      const title = String(p.title || "").trim();
      const vendor = String(p.vendor || "").trim();
      const handle = String(p.handle || "").toLowerCase();
      if (!title) continue;

      const brand = matchBrand(vendor, title);
      if (!brand) continue;

      const body = stripHtml(String(p.body_html || ""));
      const tags = Array.isArray(p.tags)
        ? p.tags.map(String)
        : typeof p.tags === "string"
          ? p.tags.split(",").map((x) => x.trim())
          : [];
      const variants = (p.variants as Record<string, unknown>[]) || [];
      const prices = variants
        .map((v) => Number(v.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      const priceMin = prices.length ? Math.min(...prices) : null;
      const images = (p.images as Record<string, unknown>[]) || [];
      const imageUrl = images[0]?.src ? String(images[0].src) : null;
      const permalink = `https://${host}/products/${handle}`;
      const combined = `${title} ${body} ${tags.join(" ")}`;

      const key = `${brand.id}::${norm(title)}`;
      const existing = existingMap.get(key);
      if (existing) {
        let touched = false;
        if (!existing.image.localPath && !existing.image.sourceUrl && imageUrl) {
          existing.image.sourceUrl = imageUrl;
          existing.image.licenseStatus = "authorized-retailer-cdn";
          existing.image.verified = true;
          touched = true;
        }
        if (existing.gender === "Unknown") {
          const g = extractGender(combined);
          if (g !== "Unknown") {
            existing.gender = g;
            touched = true;
          }
        }
        if (!existing.descriptionEn && body.length > 20) {
          existing.descriptionEn = body.slice(0, 600);
          touched = true;
        }
        if (existing.prices.length === 0 && priceMin !== null) {
          existing.prices = [
            {
              amount: priceMin,
              min: priceMin,
              max: Math.max(...prices),
              currency: cur,
              region: cur === "AED" ? "UAE" : "Global",
              sizeMl: extractSizesMl(combined)[0] ?? null,
              type: "verified-retailer",
              sourceUrl: permalink,
              verifiedAt: today,
            },
          ];
          touched = true;
        }
        if (existing.mainAccords.length === 0) {
          const acc = extractAccords(combined);
          if (acc.length > 0) {
            existing.mainAccords = acc;
            touched = true;
          }
        }
        if (touched) enrichedExisting += 1;
        continue;
      }

      // Add new verified fragrance
      let id = `${brand.id}-${slugify(handle || title)}`.slice(0, 88);
      if (!id || existingIds.has(id)) {
        let s = 2;
        while (existingIds.has(`${id}-${s}`)) s += 1;
        id = `${id}-${s}`;
      }

      const rec: Fragrance = {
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
        notes: { top: [], middle: [], base: [] },
        notesMode: "none",
        mainAccords: extractAccords(combined),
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
                  region: cur === "AED" ? "UAE" : "Global",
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
          licenseStatus: imageUrl ? "authorized-retailer-cdn" : "unavailable",
          verified: Boolean(imageUrl),
        },
        officialUrl: permalink,
        sources: [permalink],
        similar: [],
        alternatives: [],
        verificationStatus: "verified-retailer",
        alternativeResearchStatus: "pending-research",
        dataTier: "expanded-verified",
      };

      frags.push(rec);
      existingIds.add(id);
      existingMap.set(key, rec);
      added += 1;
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
    totalBrands: brands.length,
    totalFragrances: frags.length,
    addedFromRetailers: added,
    enrichedExistingFromRetailers: enrichedExisting,
  });
}

main();
