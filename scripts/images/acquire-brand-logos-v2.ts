import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type BrandRecord = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  officialUrl: string | null;
};

function resolveUrl(src: string, base: string): string | null {
  try {
    if (src.startsWith("data:")) return null;
    if (src.startsWith("//")) return `https:${src}`;
    return new URL(src, base).toString();
  } catch {
    return null;
  }
}

function extFromContentType(ct: string, url: string): string {
  const lower = ct.toLowerCase();
  if (lower.includes("svg")) return "svg";
  if (lower.includes("webp")) return "webp";
  if (lower.includes("jpeg") || lower.includes("jpg")) return "jpg";
  if (lower.includes("png")) return "png";
  const m = url.match(/\.(svg|webp|png|jpe?g)(?:$|\?)/i);
  if (m) return m[1].toLowerCase() === "jpeg" ? "jpg" : m[1].toLowerCase();
  return "png";
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      ["-4", "-sL", "-m", "12", "-A", "Mozilla/5.0", url],
      { maxBuffer: 5 * 1024 * 1024 },
    );
    if (!stdout || /Just a moment\.\.\./i.test(stdout)) return null;
    return stdout;
  } catch {
    return null;
  }
}

async function downloadLogo(
  url: string,
): Promise<{ buf: Buffer; ext: string } | null> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      [
        "-4",
        "-sL",
        "-m",
        "12",
        "-A",
        "Mozilla/5.0",
        "-w",
        "\n__CT__:%{content_type}",
        url,
      ],
      { encoding: "buffer", maxBuffer: 5 * 1024 * 1024 },
    );
    const marker = Buffer.from("\n__CT__:");
    const idx = stdout.lastIndexOf(marker);
    if (idx === -1) return null;
    const buf = stdout.subarray(0, idx);
    const ct = stdout.subarray(idx + marker.length).toString("utf8").trim();
    if (buf.length < 350) return null;
    if (!ct.startsWith("image/") && !url.match(/\.(svg|png|jpe?g|webp)(?:$|\?)/i)) {
      return null;
    }
    const ext = extFromContentType(ct, url);
    if (ext === "svg" && !buf.toString("utf8", 0, 400).includes("<svg")) return null;
    return { buf, ext };
  } catch {
    return null;
  }
}

function extractInlineHeaderSvg(html: string): string | null {
  const header = html.match(/<header\b[\s\S]{0,25000}?<\/header>/i)?.[0] || html.slice(0, 25000);
  for (const m of header.matchAll(/<svg\b[^>]*>[\s\S]{50,15000}?<\/svg>/gi)) {
    const svg = m[0];
    if (/viewBox/i.test(svg) && !/search|cart|bag|user|menu|close|arrow|heart/i.test(svg.slice(0, 200))) {
      if (/logo|brand/i.test(svg) || svg.length > 350) {
        return svg.includes("xmlns=")
          ? svg
          : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
      }
    }
  }
  return null;
}

function extractCandidates(html: string, baseUrl: string): string[] {
  const candidates: string[] = [];
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/logo|brand|header/i.test(tag)) continue;
    const srcM = tag.match(/\b(?:src|data-src)\s*=\s*["']([^"']+)["']/i);
    if (srcM) {
      const u = resolveUrl(srcM[1], baseUrl);
      if (u) candidates.push(u);
    }
  }
  for (const re of [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i,
  ]) {
    const m = html.match(re);
    if (m) {
      const u = resolveUrl(m[1], baseUrl);
      if (u) candidates.push(u);
    }
  }
  return [...new Set(candidates)];
}

function csvEscape(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

async function main() {
  const brands = JSON.parse(
    await readFile("data/brands/brands.json", "utf8"),
  ) as BrandRecord[];
  await mkdir("src/assets/brands", { recursive: true });
  const existingFiles = await readdir("src/assets/brands");
  const existingSlugs = new Set(
    existingFiles.map((f) => f.replace(/\.[^.]+$/, "").toLowerCase()),
  );

  let downloaded = 0;
  const missingRows: Array<{
    brandId: string;
    brand: string;
    attemptedSources: string;
    result: string;
    reason: string;
  }> = [];

  for (const b of brands) {
    const slug = b.nameEn.toLowerCase().replace(/\s+/g, "-");
    if (existingSlugs.has(slug) || existingSlugs.has(b.id)) continue;

    if (!b.officialUrl) {
      missingRows.push({
        brandId: b.id,
        brand: b.nameEn,
        attemptedSources: "None (no officialUrl in registry)",
        result: "Unavailable",
        reason: "No verified independent official website URL recorded",
      });
      continue;
    }

    const urlsToTry = [b.officialUrl];
    if (!b.officialUrl.includes("://www.") && !b.officialUrl.includes("mydubaifragrances.com")) {
      urlsToTry.push(b.officialUrl.replace("://", "://www."));
    }

    let saved = false;
    let lastReason = "Fetch failed or HTTP blocked";

    for (const targetUrl of urlsToTry) {
      if (targetUrl.includes("mydubaifragrances.com")) {
        lastReason = "Distributor collection page only; independent brand logo not hosted separately";
        continue;
      }
      await sleep(120);
      const html = await fetchHtml(targetUrl);
      if (!html) continue;

      const candidates = extractCandidates(html, targetUrl);
      for (const cUrl of candidates.slice(0, 5)) {
        const res = await downloadLogo(cUrl);
        if (res) {
          const outName = `${slug}.${res.ext}`;
          await writeFile(`src/assets/brands/${outName}`, res.buf);
          downloaded += 1;
          saved = true;
          break;
        }
      }
      if (saved) break;

      const inlineSvg = extractInlineHeaderSvg(html);
      if (inlineSvg) {
        await writeFile(`src/assets/brands/${slug}.svg`, inlineSvg, "utf8");
        downloaded += 1;
        saved = true;
        break;
      }
      lastReason = "HTML fetched but no valid brand logo image or header SVG matched";
    }

    if (!saved) {
      missingRows.push({
        brandId: b.id,
        brand: b.nameEn,
        attemptedSources: urlsToTry.join(" | "),
        result: "Not acquired",
        reason: lastReason,
      });
    }
  }

  await mkdir("reports", { recursive: true });
  await writeFile(
    "reports/missing-brand-logos.csv",
    [
      "Brand ID,Brand,Attempted Sources,Result,Reason",
      ...missingRows.map((r) =>
        [r.brandId, r.brand, r.attemptedSources, r.result, r.reason]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\n"),
    "utf8",
  );

  const finalFiles = await readdir("src/assets/brands");
  console.log({
    totalBrands: brands.length,
    newlyDownloaded: downloaded,
    totalLogosNow: finalFiles.length,
    stillMissing: missingRows.length,
  });
}

main();
