import { mkdir, readFile, writeFile } from "node:fs/promises";

async function main() {
  const brands = JSON.parse(
    await readFile("data/brands/brands.json", "utf8"),
  ) as { id: string; nameEn: string; countryCode: string; officialUrl: string | null }[];
  const fragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as {
    id: string;
    brand: string;
    brandId: string;
    nameEn: string;
    image: { localPath: string | null; sourceUrl: string | null };
    sources: string[];
  }[];
  const refs = JSON.parse(
    await readFile("data/reference-fragrances/references.json", "utf8"),
  ) as { id: string; nameEn: string; imageLocalPath: string | null }[];
  const rels = JSON.parse(
    await readFile("data/relationships/alternatives.json", "utf8"),
  ) as { arabianFragranceId: string; referenceFragranceId: string }[];

  const errors: string[] = [];
  const brandIds = new Set(brands.map((b) => b.id));
  const fragIds = new Set<string>();
  const refIds = new Set(refs.map((r) => r.id));

  for (const f of fragrances) {
    if (fragIds.has(f.id)) errors.push(`Duplicate fragrance id: ${f.id}`);
    fragIds.add(f.id);
    if (!f.brand || !f.nameEn) errors.push(`Missing identity: ${f.id}`);
    if (!brandIds.has(f.brandId)) errors.push(`Unknown brandId ${f.brandId} on ${f.id}`);
    if (f.image?.sourceUrl && !/^https?:\/\//i.test(f.image.sourceUrl)) {
      errors.push(`Invalid image sourceUrl on ${f.id}: ${f.image.sourceUrl}`);
    }
  }

  for (const r of rels) {
    if (!fragIds.has(r.arabianFragranceId))
      errors.push(`Broken relationship arabianFragranceId: ${r.arabianFragranceId}`);
    if (!refIds.has(r.referenceFragranceId))
      errors.push(`Broken relationship referenceFragranceId: ${r.referenceFragranceId}`);
  }

  const report = {
    validatedAt: new Date().toISOString(),
    brands: brands.length,
    fragrances: fragrances.length,
    referenceFragrances: refs.length,
    relationships: rels.length,
    errors: errors.length,
    sampleErrors: errors.slice(0, 20),
  };

  await mkdir("reports/source-validation", { recursive: true });
  await writeFile(
    "reports/source-validation/validation.json",
    JSON.stringify(report, null, 2),
    "utf8",
  );

  console.log(JSON.stringify(report, null, 2));
  if (errors.length > 0) process.exit(1);
}

main();
