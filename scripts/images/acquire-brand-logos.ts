import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type BrandRecord = {
  id: string;
  nameEn: string;
  officialUrl: string | null;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
    return stdout || null;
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

function extractLogoCandidates(html: string, baseUrl: string): string[] {
  const candidates: string[] = [];
  // 1. <img> tags whose class/id/alt/src mentions logo
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/logo/i.test(tag)) continue;
    const srcM = tag.match(/\b(?:src|data-src)\s*=\s*["']([^"']+)["']/i);
    if (srcM) {
      const u = resolveUrl(srcM[1], baseUrl);
      if (u && !/favicon/i.test(u)) candidates.push(u);
    }
  }
  // 2. og:image or apple-touch-icon fallback
  const og = html.match(
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
  );
  if (og) {
    const u = resolveUrl(og[1], baseUrl);
    if (u) candidates.push(u);
  }
  const icon = html.match(
    /<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i,
  );
  if (icon) {
    const u = resolveUrl(icon[1], baseUrl);
    if (u) candidates.push(u);
  }
  return [...new Set(candidates)];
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
  let skippedExisting = 0;
  let failed = 0;
  const report: Array<{ brand: string; status: string; file?: string; source?: string }> = [];

  for (const b of brands) {
    const slug = b.nameEn.toLowerCase().replace(/\s+/g, "-");
    if (existingSlugs.has(slug) || existingSlugs.has(b.id)) {
      skippedExisting += 1;
      continue;
    }
    if (!b.officialUrl || b.officialUrl.includes("mydubaifragrances.com")) {
      report.push({ brand: b.nameEn, status: "no-independent-official-url" });
      continue;
    }

    await sleep(150);
    const html = await fetchHtml(b.officialUrl);
    if (!html) {
      failed += 1;
      report.push({ brand: b.nameEn, status: "fetch-failed", source: b.officialUrl });
      continue;
    }
    const candidates = extractLogoCandidates(html, b.officialUrl);
    let saved = false;
    for (const url of candidates.slice(0, 4)) {
      const res = await downloadLogo(url);
      if (res) {
        const outName = `${slug}.${res.ext}`;
        await writeFile(`src/assets/brands/${outName}`, res.buf);
        downloaded += 1;
        saved = true;
        report.push({ brand: b.nameEn, status: "downloaded", file: outName, source: url });
        break;
      }
    }
    if (!saved) {
      failed += 1;
      report.push({ brand: b.nameEn, status: "no-valid-logo-found", source: b.officialUrl });
    }
  }

  await mkdir("reports", { recursive: true });
  await writeFile("reports/brand-logos-audit.json", JSON.stringify(report, null, 2), "utf8");
  console.log({ totalBrands: brands.length, skippedExisting, downloaded, failed });
}

main();
