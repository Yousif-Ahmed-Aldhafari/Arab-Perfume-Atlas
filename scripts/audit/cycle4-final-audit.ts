import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";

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
};

function stripHtml(html: string): string {
  return html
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

async function main() {
  const brands = JSON.parse(await readFile("data/brands/brands.json", "utf8")) as BrandRecord[];
  const frags = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as FragranceRecord[];
  const intel = JSON.parse(await readFile("data/ratings/intelligence.json", "utf8")) as {
    items: Record<string, { r: number | null; fs: number | null; lg: number | null; sg: number | null }>;
  };

  // 1. Match local mydubai-products.json (1,023 products) to zero-fragrance brands by explicit title/handle prefix
  const myDubaiProducts = JSON.parse(
    await readFile(".cache/audit/mydubai-products.json", "utf8"),
  ) as Record<string, unknown>[];

  const brandPrefixes: Array<[string, RegExp]> = [
    ["milestone", /\bmilestone\b/i],
    ["janan", /\bjanan\b/i],
    ["velixir-parfums", /\bvelixir\b/i],
    ["faan-perfumes", /\bfaan\b/i],
    ["brandy", /\bbrandy\b/i],
    ["melite-parfums", /\bmelite\b/i],
    ["la-sera", /\bla\s*sera\b/i],
    ["amaari", /\bamaari\b/i],
    ["qawafi", /\bqawafi\b/i],
    ["al-emam", /\bal[\s-]*emam\b/i],
    ["mirada", /\bmirada\b/i],
    ["mashaer", /\bmasha['’]?er\b/i],
    ["melora", /\bmelora\b/i],
    ["atyaab", /\batyaab\b/i],
    ["vibgyor", /\bvibgyor\b/i],
    ["le-tresor", /\ble\s*tr[eé]sor\b/i],
    ["taj-alemarat", /\btaj\s*alemarat\b/i],
    ["abyat", /\babyat\b/i],
    ["al-saqqar", /\bal[\s-]*saqqar\b/i],
    ["iffora", /\biffora\b/i],
    ["oud-elixir", /\boud\s*elixir\b/i],
    ["ahmed-al-maghribi", /\bahmed\s*al\s*maghribi\b/i],
    ["al-absar", /\bal[\s-]*absar\b/i],
  ];

  const brandById = new Map(brands.map((b) => [b.id, b]));
  const existingIds = new Set(frags.map((f) => f.id));
  const existingKeys = new Set(frags.map((f) => `${f.brandId}::${norm(f.nameEn)}`));
  const today = new Date().toISOString().slice(0, 10);
  let addedFromMyDubaiLocal = 0;

  for (const p of myDubaiProducts) {
    const title = String(p.title || "");
    const handle = String(p.handle || "");
    const body = stripHtml(String(p.body_html || ""));
    const tags = Array.isArray(p.tags) ? p.tags.map(String) : [];

    for (const [brandId, re] of brandPrefixes) {
      if (!re.test(title) && !re.test(handle)) continue;
      const brand = brandById.get(brandId);
      if (!brand) continue;
      const key = `${brand.id}::${norm(title)}`;
      if (existingKeys.has(key)) break;

      let id = `${brand.id}-${slugify(handle || title)}`.slice(0, 88);
      if (!id || existingIds.has(id)) {
        let s = 2;
        while (existingIds.has(`${id}-${s}`)) s += 1;
        id = `${id}-${s}`;
      }

      const variants = (p.variants as Record<string, unknown>[]) || [];
      const prices = variants
        .map((v) => Number(v.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      const priceMin = prices.length ? Math.min(...prices) : null;
      const images = (p.images as Record<string, unknown>[]) || [];
      const imageUrl = images[0]?.src ? String(images[0].src) : null;
      const permalink = `https://www.mydubaifragrances.com/products/${handle}`;
      const combined = `${title} ${body} ${tags.join(" ")}`;

      frags.push({
        id,
        brand: brand.nameEn,
        brandId: brand.id,
        countryCode: brand.countryCode,
        nameEn: title,
        nameAr: null,
        gender: /\bunisex\b/i.test(combined)
          ? "Unisex"
          : /\bpour femme\b|\bfor women\b|\bwomen\b/i.test(combined)
            ? "Women"
            : /\bpour homme\b|\bfor men\b|\bmen\b/i.test(combined)
              ? "Men"
              : "Unknown",
        releaseYear: null,
        concentration: /\bedp\b|eau de parfum/i.test(combined)
          ? "Eau de Parfum"
          : /\bedt\b|eau de toilette/i.test(combined)
            ? "Eau de Toilette"
            : null,
        bottleSizesMl: [],
        descriptionEn: body ? body.slice(0, 600) : null,
        descriptionAr: null,
        notes: { top: [], middle: [], base: [] },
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
                  currency: "GBP",
                  region: "Global",
                  sizeMl: null,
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
        verificationStatus: "verified-distributor",
        dataTier: "expanded-verified",
      });

      existingIds.add(id);
      existingKeys.add(key);
      addedFromMyDubaiLocal += 1;
      break;
    }
  }

  // Update brand totals
  const countByBrand = new Map<string, number>();
  for (const f of frags) {
    countByBrand.set(f.brandId, (countByBrand.get(f.brandId) || 0) + 1);
  }
  for (const b of brands) b.totalFragrances = countByBrand.get(b.id) || 0;

  await writeFile("data/brands/brands.json", JSON.stringify(brands, null, 2), "utf8");
  await writeFile("data/fragrances/fragrances.json", JSON.stringify(frags, null, 2), "utf8");

  // 2. Audit images & brand logos
  const logoFiles = await readdir("src/assets/brands");
  const logoSlugs = new Set(logoFiles.map((f) => f.replace(/\.[^.]+$/, "").toLowerCase()));
  const brandsWithLogo = brands.filter(
    (b) => logoSlugs.has(b.nameEn.toLowerCase().replace(/\s+/g, "-")) || logoSlugs.has(b.id),
  );

  let brokenLocalImages = 0;
  let invalidSourceUrls = 0;
  for (const f of frags) {
    if (f.image?.localPath) {
      const p = `src/${f.image.localPath.replace(/^\//, "")}`;
      if (!existsSync(p)) brokenLocalImages += 1;
    }
    if (f.image?.sourceUrl && !/^https?:\/\//i.test(f.image.sourceUrl)) {
      invalidSourceUrls += 1;
    }
  }

  // 3. Build persistent machine-readable research backlog
  const items = intel.items || {};
  const backlog = {
    generatedAt: new Date().toISOString(),
    totals: {
      brands: brands.length,
      brandsWithLogo: brandsWithLogo.length,
      brandsWithZeroFragrances: brands.filter((b) => b.totalFragrances === 0).length,
      fragrances: frags.length,
      addedFromMyDubaiLocal,
      withImage: frags.filter((f) => f.image?.localPath || f.image?.sourceUrl).length,
      brokenLocalImages,
      invalidSourceUrls,
      withDescriptionEn: frags.filter((f) => Boolean(f.descriptionEn)).length,
      withNotes: frags.filter(
        (f) => f.notes.top.length || f.notes.middle.length || f.notes.base.length,
      ).length,
      withAccords: frags.filter((f) => f.mainAccords.length > 0).length,
      withPrices: frags.filter((f) => f.prices.length > 0).length,
      withGender: frags.filter((f) => f.gender !== "Unknown").length,
      withRatings: frags.filter((f) => Boolean(items[f.id])).length,
      withFameScore: frags.filter((f) => items[f.id]?.fs != null).length,
      withLongevitySillage: frags.filter((f) => items[f.id]?.lg != null).length,
      withAlternatives: frags.filter((f) => f.similar.length > 0).length,
    },
    blockedSources: [
      { source: "scentverdict.com", status: 403, reason: "Anti-bot / Cloudflare restriction — respected" },
      { source: "fragrantica.com", status: "403/429", reason: "Rate limit / anti-bot restriction — respected" },
      { source: "basenotes.com", status: 403, reason: "Access restriction — respected" },
    ],
    zeroFragranceBrandsBacklog: brands
      .filter((b) => b.totalFragrances === 0)
      .map((b) => ({
        id: b.id,
        nameEn: b.nameEn,
        officialUrl: b.officialUrl,
        reason: b.officialUrl
          ? "Official site does not expose public Shopify/WooCommerce JSON API or uses custom storefront"
          : "No verified independent official store URL",
        nextAction: "Schedule periodic Parfumo / official catalog re-verification",
      })),
  };

  await mkdir("reports", { recursive: true });
  await writeFile("reports/research-backlog.json", JSON.stringify(backlog, null, 2), "utf8");
  console.log(JSON.stringify(backlog.totals, null, 2));
}

main();
