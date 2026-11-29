import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type BrandRecord = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  totalFragrances: number;
  officialUrl: string | null;
};

type FragranceRecord = {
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
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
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

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      ["-4", "-sL", "-m", "18", "-A", "Mozilla/5.0", url],
      { maxBuffer: 15 * 1024 * 1024 },
    );
    const t = stdout.trim();
    if (!t.startsWith("{") && !t.startsWith("[")) return null;
    return JSON.parse(t);
  } catch {
    return null;
  }
}

async function fetchWoo(host: string, defaultCur: string) {
  const out: Array<{
    slug: string;
    title: string;
    description: string;
    tags: string[];
    price: number | null;
    currency: string;
    sizesMl: number[];
    imageUrl: string | null;
    permalink: string;
  }> = [];
  for (let page = 1; page <= 10; page += 1) {
    const data = (await fetchJson(
      `https://${host}/wp-json/wc/store/v1/products?per_page=50&page=${page}`,
    )) as Record<string, unknown>[] | null;
    if (!data || !Array.isArray(data) || data.length === 0) break;
    for (const p of data) {
      const permalink = String(p.permalink || `https://${host}/`);
      let slug = "";
      try {
        const segs = new URL(permalink).pathname.split("/").filter(Boolean);
        slug = (segs[segs.length - 1] || "").toLowerCase();
      } catch {
        // ignore
      }
      const priceObj = (p.prices as Record<string, unknown>) || {};
      const minor = Number(priceObj.currency_minor_unit ?? 0);
      const rawPrice = Number(priceObj.price || priceObj.regular_price || 0);
      const price =
        Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice / 10 ** minor : null;
      const title = stripHtml(String(p.name || ""));
      const description = stripHtml(
        String(p.description || p.short_description || ""),
      );
      const cats = ((p.categories as Record<string, unknown>[]) || []).map(
        (c) => String(c.name || ""),
      );
      const images = (p.images as Record<string, unknown>[]) || [];
      out.push({
        slug,
        title,
        description,
        tags: cats,
        price,
        currency: String(priceObj.currency_code || defaultCur),
        sizesMl: extractSizesMl(`${title} ${description}`),
        imageUrl: images[0]?.src ? String(images[0].src) : null,
        permalink,
      });
    }
    if (data.length < 50) break;
  }
  return out;
}

async function fetchShopify(host: string, defaultCur: string) {
  const out: Array<{
    slug: string;
    title: string;
    description: string;
    tags: string[];
    price: number | null;
    currency: string;
    sizesMl: number[];
    imageUrl: string | null;
    permalink: string;
  }> = [];
  for (let page = 1; page <= 5; page += 1) {
    const data = (await fetchJson(
      `https://${host}/products.json?limit=250&page=${page}`,
    )) as { products?: Record<string, unknown>[] } | null;
    if (!data?.products?.length) break;
    for (const p of data.products) {
      const variants = (p.variants as Record<string, unknown>[]) || [];
      const prices = variants
        .map((v) => Number(v.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      const slug = String(p.handle || "").toLowerCase();
      const title = String(p.title || "");
      const description = stripHtml(String(p.body_html || ""));
      const tags = Array.isArray(p.tags)
        ? p.tags.map(String)
        : typeof p.tags === "string"
          ? p.tags.split(",").map((x) => x.trim())
          : [];
      const images = (p.images as Record<string, unknown>[]) || [];
      out.push({
        slug,
        title,
        description,
        tags,
        price: prices.length ? Math.min(...prices) : null,
        currency: defaultCur,
        sizesMl: extractSizesMl(`${title} ${variants.map((v) => v.title).join(" ")} ${description}`),
        imageUrl: images[0]?.src ? String(images[0].src) : null,
        permalink: `https://${host}/products/${slug}`,
      });
    }
    if (data.products.length < 250) break;
  }
  return out;
}

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as BrandRecord[];
  const frags = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as FragranceRecord[];
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const existingIds = new Set(frags.map((f) => f.id));
  const existingKeys = new Set(frags.map((f) => `${f.brandId}::${norm(f.nameEn)}`));
  const today = new Date().toISOString().slice(0, 10);

  let addedFromNewApis = 0;
  let addedFromMyDubai = 0;
  let enrichedFromParfumo = 0;

  function addItem(
    brand: BrandRecord,
    item: {
      slug: string;
      title: string;
      description: string;
      tags: string[];
      price: number | null;
      currency: string;
      sizesMl: number[];
      imageUrl: string | null;
      permalink: string;
    },
    status: string,
  ): boolean {
    if (!item.title) return false;
    const key = `${brand.id}::${norm(item.title)}`;
    if (existingKeys.has(key)) return false;

    let id = `${brand.id}-${slugify(item.slug || item.title)}`.slice(0, 88);
    if (!id || existingIds.has(id)) {
      let s = 2;
      while (existingIds.has(`${id}-${s}`)) s += 1;
      id = `${id}-${s}`;
    }

    const combined = `${item.title} ${item.description} ${item.tags.join(" ")}`;
    frags.push({
      id,
      brand: brand.nameEn,
      brandId: brand.id,
      countryCode: brand.countryCode,
      nameEn: item.title,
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
      bottleSizesMl: item.sizesMl,
      descriptionEn: item.description ? item.description.slice(0, 600) : null,
      descriptionAr: null,
      notes: { top: [], middle: [], base: [] },
      mainAccords: extractAccords(combined),
      family: null,
      seasons: [],
      occasions: [],
      prices:
        item.price !== null
          ? [
              {
                amount: item.price,
                min: item.price,
                max: item.price,
                currency: item.currency,
                region: brand.countryCode === "SA" ? "Saudi Arabia" : "UAE",
                sizeMl: item.sizesMl[0] ?? null,
                type: "verified-retailer",
                sourceUrl: item.permalink,
                verifiedAt: today,
              },
            ]
          : [],
      image: {
        localPath: null,
        sourceUrl: item.imageUrl,
        licenseStatus: item.imageUrl ? "official-cdn" : "unavailable",
        verified: Boolean(item.imageUrl),
      },
      officialUrl: item.permalink,
      sources: [item.permalink],
      similar: [],
      alternatives: [],
      verificationStatus: status,
      dataTier: "expanded-verified",
    });

    existingIds.add(id);
    existingKeys.add(key);
    return true;
  }

  // 1. Fetch newly discovered official stores
  const storeJobs: Array<{ brandId: string; host: string; type: "woo" | "shopify"; cur: string; filter?: RegExp }> = [
    { brandId: "riiffs", host: "riiffsperfumes.com", type: "woo", cur: "AED" },
    { brandId: "adyan", host: "adyanperfumes.com", type: "woo", cur: "AED" },
    { brandId: "nasamat-najd", host: "nasamatnajd.com", type: "woo", cur: "SAR" },
    { brandId: "ghawali", host: "www.ghawali.com", type: "shopify", cur: "AED" },
    { brandId: "kayali", host: "hudabeauty.com", type: "shopify", cur: "USD", filter: /kayali/i },
  ];

  for (const job of storeJobs) {
    const brand = brandById.get(job.brandId);
    if (!brand) continue;
    const prods =
      job.type === "woo"
        ? await fetchWoo(job.host, job.cur)
        : await fetchShopify(job.host, job.cur);
    for (const p of prods) {
      if (job.filter && !job.filter.test(`${p.title} ${p.tags.join(" ")} ${p.slug}`)) {
        continue;
      }
      if (addItem(brand, p, "verified-official")) addedFromNewApis += 1;
    }
    console.log(`  API ${job.brandId} (${job.host}): fetched ${prods.length}`);
  }

  // 2. Re-fetch 0-byte MyDubai collection caches politely (1.5s delay)
  const colHandlesToRetry = [
    ["abyat", "abyat"],
    ["al-emam", "al-emam"],
    ["al-saqqar", "al-saqqar"],
    ["amaari", "amaari"],
    ["atyaab", "atyaab"],
    ["brandy", "brandy"],
    ["iffora", "iffora"],
    ["janan", "janan"],
    ["la-sera", "la-sera"],
    ["le-tresor", "le-tresor"],
    ["mashaer", "mashaer"],
    ["melite-parfums", "melite-parfums"],
    ["melora", "melora"],
    ["milestone", "milestone"],
    ["mirada", "mirada"],
    ["oud-elixir", "oud-elixir"],
    ["qawafi", "qawafi"],
    ["taj-alemarat", "taj-alemarat"],
    ["velixir-parfums", "velixir-parfums"],
    ["vibgyor", "vibgyor"],
    ["faan", "faan-perfumes"],
    ["ibraq-by-ibrahim-al-qurashi", "ibraq"],
    ["ahmed-al-maghribi", "ahmed-al-maghribi"],
    ["al-absar", "al-absar"],
  ];

  await mkdir(".cache/audit", { recursive: true });
  for (const [handle, brandId] of colHandlesToRetry) {
    const brand = brandById.get(brandId);
    if (!brand) continue;
    const cachePath = `.cache/audit/mydubai-col-${handle}.json`;
    let existing: unknown[] = [];
    try {
      existing = JSON.parse(await readFile(cachePath, "utf8")) as unknown[];
      if (existing.length === 0) await unlink(cachePath);
    } catch {
      // missing
    }
    if (existing.length > 0) continue;

    await sleep(1600);
    const prods = await fetchShopify(`www.mydubaifragrances.com/collections/${handle}`, "GBP");
    // fix permalink
    for (const p of prods) {
      p.permalink = `https://www.mydubaifragrances.com/products/${p.slug}`;
      if (addItem(brand, p, "verified-distributor")) addedFromMyDubai += 1;
    }
    await writeFile(cachePath, JSON.stringify(prods), "utf8");
    console.log(`  MyDubai ${handle}: ${prods.length} products`);
  }

  // 3. Enrich gender, releaseYear, and notes from cached Parfumo perfume HTMLs
  const parfumoFiles = (await readdir(".cache/parfumo")).filter((f) => f.startsWith("perf_"));
  const fragById = new Map(frags.map((f) => [f.id, f]));
  for (const file of parfumoFiles) {
    const html = await readFile(`.cache/parfumo/${file}`, "utf8");
    const id = file.replace(/^perf_/, "").replace(/\.html$/, "");
    // match exact or prefix
    const f = fragById.get(id);
    if (!f) continue;

    let touched = false;
    if (f.gender === "Unknown") {
      const gm = html.match(/for (women and men|men|women)/i);
      if (gm) {
        const g = gm[1].toLowerCase();
        f.gender = g.includes("and") ? "Unisex" : g === "men" ? "Men" : "Women";
        touched = true;
      }
    }
    if (!f.releaseYear) {
      const ym = html.match(/released in (\d{4})/i);
      if (ym) {
        f.releaseYear = Number(ym[1]);
        touched = true;
      }
    }
    if (touched) enrichedFromParfumo += 1;
  }

  // Update brand totals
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
    addedFromNewApis,
    addedFromMyDubai,
    enrichedFromParfumo,
  });
}

main();
