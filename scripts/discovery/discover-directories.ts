import { mkdir, readFile, stat, writeFile } from "node:fs/promises";

const CACHE_DIR = ".cache/directories";

async function fetchCached(name: string, url: string): Promise<string> {
  await mkdir(CACHE_DIR, { recursive: true });
  const cachePath = `${CACHE_DIR}/${name}.html`;
  try {
    await stat(cachePath);
    return await readFile(cachePath, "utf8");
  } catch {
    const res = await fetch(url, {
      headers: { "User-Agent": "ArabPerfumeAtlasResearchBot/1.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const html = await res.text();
    await writeFile(cachePath, html, "utf8");
    return html;
  }
}

function cleanText(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&rsquo;|&#8217;/g, "’")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function main() {
  const discovered: { source: string; name: string; url?: string }[] = [];

  // 1. Arabesque Perfumes UAE brand directory
  try {
    const html = await fetchCached(
      "arabesque",
      "https://arabesqueperfumes.ae/en/brands",
    );
    const links = [
      ...html.matchAll(
        /<a[^>]+href=["']([^"']*\/collections\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      ),
    ];
    for (const m of links) {
      const name = cleanText(m[2]);
      if (name && name.length > 1 && name.length < 60 && !/view all|shop/i.test(name)) {
        discovered.push({
          source: "arabesqueperfumes.ae",
          name,
          url: m[1].startsWith("http")
            ? m[1]
            : `https://arabesqueperfumes.ae${m[1]}`,
        });
      }
    }
  } catch (e) {
    console.error("Arabesque error:", e);
  }

  // 2. Zamoori UK Arabian Fragrance Brands Directory
  try {
    const html = await fetchCached(
      "zamoori",
      "https://zamoori.co.uk/pages/arabian-fragrance-brands-directory",
    );
    const links = [
      ...html.matchAll(
        /<a[^>]+href=["']([^"']*\/collections\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      ),
    ];
    for (const m of links) {
      const name = cleanText(m[2]);
      if (name && name.length > 1 && name.length < 60 && !/view all|shop|collection/i.test(name)) {
        discovered.push({
          source: "zamoori.co.uk",
          name,
          url: m[1].startsWith("http")
            ? m[1]
            : `https://zamoori.co.uk${m[1]}`,
        });
      }
    }
  } catch (e) {
    console.error("Zamoori error:", e);
  }

  // Deduplicate by lowercase name
  const unique = new Map<string, { name: string; sources: string[] }>();
  for (const item of discovered) {
    const key = item.name.toLowerCase();
    const prev = unique.get(key);
    if (prev) {
      if (!prev.sources.includes(item.source)) prev.sources.push(item.source);
    } else {
      unique.set(key, { name: item.name, sources: [item.source] });
    }
  }

  await mkdir("data/sources", { recursive: true });
  const out = [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
  await writeFile(
    "data/sources/directory-brands.json",
    JSON.stringify(out, null, 2),
    "utf8",
  );
  console.log(`Discovered ${out.length} unique brand entries from directories.`);
}

main();
