import { readFile, writeFile } from "node:fs/promises";

type Json = Record<string, unknown>;
type Fragrance = Json & { id: string; brand: string; nameEn: string; officialUrl: string | null; nameAliases?: string[]; identityResolution?: { status?: string; evidence?: unknown; reason?: string; verifiedAt?: string } };

const header = "Fragrance ID,Brand,Previous Name,Corrected Name,Reason,Supporting Evidence,Source URL,Verification Date";
const csv = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

async function main() {
  const reportPath = "reports/corrected-fragrance-names.csv";
  const existing = (await readFile(reportPath, "utf8")).trim().split("\n").filter((line) => line && line !== header);
  const fragrances = JSON.parse(await readFile("data/fragrances/fragrances.json", "utf8")) as Fragrance[];
  const byId = new Map(fragrances.map((f) => [f.id, f]));
  const merged = JSON.parse(await readFile("reports/merged-fragrances.json", "utf8")) as { merges?: Json[] };
  const generated: string[] = [];

  for (const item of merged.merges ?? []) {
    const id = String(item.canonicalId ?? "");
    const fragrance = byId.get(id);
    if (!fragrance) continue;
    const corrected = String(item.canonicalEnglish ?? item.canonicalName ?? fragrance.nameEn);
    const previousValues = [
      item.previousEnglishTitle,
      item.previousName,
      ...(Array.isArray(item.previousNames) ? item.previousNames : []),
    ].filter((value): value is string => typeof value === "string" && value.trim() !== "" && value !== corrected);
    const evidence = Array.isArray(item.evidence) ? item.evidence.join(" | ") : String(item.evidence ?? fragrance.officialUrl ?? "");
    for (const previous of previousValues) {
      generated.push([
        id, fragrance.brand, previous, corrected,
        item.reason ?? "Verified canonical identity reconciliation",
        evidence, evidence.split(" | ")[0], item.verifiedAt ?? "2026-11-30",
      ].map(csv).join(","));
    }
  }

  for (const fragrance of fragrances) {
    if (fragrance.identityResolution?.status !== "verified-corrected-identity") continue;
    const evidenceValue = fragrance.identityResolution.evidence ?? fragrance.officialUrl ?? "";
    const evidence = Array.isArray(evidenceValue) ? evidenceValue.join(" | ") : String(evidenceValue);
    for (const previous of fragrance.nameAliases ?? []) {
      if (!previous || previous === fragrance.nameEn) continue;
      generated.push([
        fragrance.id, fragrance.brand, previous, fragrance.nameEn,
        fragrance.identityResolution.reason ?? "Official product content corrected a stale or misleading acquired identity",
        evidence, evidence.split(" | ")[0], fragrance.identityResolution.verifiedAt ?? "2026-11-30",
      ].map(csv).join(","));
    }
  }

  const rows = [...new Set([...existing, ...generated])];
  await writeFile(reportPath, [header, ...rows].join("\n") + "\n", "utf8");
  console.log({ existingRows: existing.length, generatedRows: generated.length, totalRows: rows.length });
}

main();
