import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import type { BrandSeed } from "../discovery/build-brand-registry";

const CACHE_ROOT = ".cache/sitemaps";

const ANCILLARY_RE =
  /\b(bakhoor|bakhour|incense|bukhoor|air\s*freshener|room\s*spray|linen\s*spray|body\s*mist|body\s*spray|deodorant|deo\b|candle|diffuser|gift\s*set|discovery\s*set|sample\s*set|samples?\b|shower\s*gel|body\s*lotion|hand\s*cream|soap|shampoo|hair\s*mist|beard\s*oil|gift\s*box|tote\s*bag|voucher|e-gift)\b/i;

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&#8217;|&rsquo;/g, "’")
    .trim();
}

async function fetchTextCached(
  cachePath: string,
  url: string,
): Promise<string | null> {
  try {
    await stat(cachePath);
    return await readFile(cachePath, "utf8");
  } catch {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "ArabPerfumeAtlasResearchBot/1.0" },
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const text = await res.text();
      await writeFile(cachePath, text, "utf8");
      return text;
    } catch {
      return null;
    }
  }
}

export type AcquiredItem = {
  brandId: string;
  brandNameEn: string;
  brandNameAr: string;
  countryCode: string;
  title: string;
  handle: string;
  productUrl: string;
  imageUrl: string | null;
  sourceSitemap: string;
};

async function processBrand(brand: BrandSeed): Promise<{
  brandId: string;
  status: string;
  perfumes: AcquiredItem[];
  ancillary: AcquiredItem[];
}> {
  if (!brand.officialUrl) {
    return { brandId: brand.id, status: "no-official-url", perfumes: [], ancillary: [] };
  }

  const base = brand.officialUrl.replace(/\/$/, "");
  const brandCache = `${CACHE_ROOT}/${brand.id}`;
  await mkdir(brandCache, { recursive: true });

  const rootXml = await fetchTextCached(
    `${brandCache}/sitemap.xml`,
    `${base}/sitemap.xml`,
  );
  if (!rootXml || !rootXml.includes("<")) {
    return { brandId: brand.id, status: "sitemap-unavailable", perfumes: [], ancillary: [] };
  }

  // Find product sitemaps (Shopify sitemap_products_* or WooCommerce product-sitemap*)
  const childLocs = [...rootXml.matchAll(/<loc>([^<]+)<\/loc>/gi)]
    .map((m) => decodeXml(m[1]))
    .filter((u) => /product/i.test(u));

  const sitemapUrls = childLocs.length
    ? childLocs
    : rootXml.includes("<image:loc>") || rootXml.includes("/products/")
      ? [`${base}/sitemap.xml`]
      : [];

  if (!sitemapUrls.length) {
    return { brandId: brand.id, status: "no-product-sitemaps", perfumes: [], ancillary: [] };
  }

  const perfumes: AcquiredItem[] = [];
  const ancillary: AcquiredItem[] = [];
  const seenUrls = new Set<string>();

  for (let idx = 0; idx < sitemapUrls.length; idx++) {
    const smUrl = sitemapUrls[idx];
    const xml =
      smUrl === `${base}/sitemap.xml`
        ? rootXml
        : await fetchTextCached(`${brandCache}/products-${idx + 1}.xml`, smUrl);
    if (!xml) continue;

    const urlBlocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)].map(
      (m) => m[1],
    );
    for (const block of urlBlocks) {
      const locMatch = block.match(/<loc>([^<]+)<\/loc>/i);
      if (!locMatch) continue;
      const productUrl = decodeXml(locMatch[1]);
      if (seenUrls.has(productUrl)) continue;
      seenUrls.add(productUrl);

      // Skip collection/category root URLs
      if (/\/products\/?$/i.test(productUrl)) continue;

      const imgLoc = block.match(/<image:loc>([^<]+)<\/image:loc>/i);
      const imgTitle = block.match(/<image:title>([^<]+)<\/image:title>/i);
      const handle =
        productUrl.split("/").filter(Boolean).pop()?.split("?")[0] || "";
      const rawTitle = imgTitle
        ? decodeXml(imgTitle[1])
        : handle.replace(/-/g, " ");

      if (!rawTitle || rawTitle.length < 2) continue;

      const item: AcquiredItem = {
        brandId: brand.id,
        brandNameEn: brand.nameEn,
        brandNameAr: brand.nameAr,
        countryCode: brand.countryCode,
        title: rawTitle,
        handle,
        productUrl,
        imageUrl: imgLoc ? decodeXml(imgLoc[1]) : null,
        sourceSitemap: smUrl,
      };

      if (ANCILLARY_RE.test(rawTitle) || ANCILLARY_RE.test(handle)) {
        ancillary.push(item);
      } else {
        perfumes.push(item);
      }
    }
  }

  return {
    brandId: brand.id,
    status: perfumes.length > 0 ? "acquired" : "empty",
    perfumes,
    ancillary,
  };
}

async function main() {
  const registry = JSON.parse(
    await readFile("data/brands/registry.json", "utf8"),
  ) as BrandSeed[];

  const allPerfumes: AcquiredItem[] = [];
  const allAncillary: AcquiredItem[] = [];
  const report: {
    brandId: string;
    nameEn: string;
    countryCode: string;
    status: string;
    perfumes: number;
    ancillary: number;
  }[] = [];

  // Process in batches of 6 to respect rate limits
  for (let i = 0; i < registry.length; i += 6) {
    const batch = registry.slice(i, i + 6);
    const res = await Promise.all(batch.map(processBrand));
    for (let j = 0; j < res.length; j++) {
      const r = res[j];
      const b = batch[j];
      allPerfumes.push(...r.perfumes);
      allAncillary.push(...r.ancillary);
      report.push({
        brandId: b.id,
        nameEn: b.nameEn,
        countryCode: b.countryCode,
        status: r.status,
        perfumes: r.perfumes.length,
        ancillary: r.ancillary.length,
      });
    }
  }

  await mkdir("data/fragrances", { recursive: true });
  await mkdir("reports/catalog-coverage", { recursive: true });

  await writeFile(
    "data/fragrances/acquired-raw.json",
    JSON.stringify(allPerfumes, null, 2),
    "utf8",
  );
  await writeFile(
    "data/fragrances/ancillary-raw.json",
    JSON.stringify(allAncillary, null, 2),
    "utf8",
  );
  await writeFile(
    "reports/catalog-coverage/sitemap-acquisition.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalBrandsProbed: registry.length,
        brandsWithAcquiredCatalogs: report.filter((r) => r.perfumes > 0).length,
        totalPerfumesAcquired: allPerfumes.length,
        totalAncillarySeparated: allAncillary.length,
        brands: report,
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log(
    `Acquired ${allPerfumes.length} perfumes and ${allAncillary.length} ancillary items across ${report.filter((r) => r.perfumes > 0).length} official brand catalogs.`,
  );
  for (const r of report.filter((x) => x.perfumes > 0)) {
    console.log(`  ${r.nameEn} (${r.countryCode}): ${r.perfumes} perfumes, ${r.ancillary} ancillary`);
  }
}

main();
