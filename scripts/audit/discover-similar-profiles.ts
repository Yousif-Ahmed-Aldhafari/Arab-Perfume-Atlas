import { readdir, readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string;
  brand: string;
  nameEn: string;
  descriptionEn: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  flatNotes?: string[];
  notesMode?: "pyramid" | "flat" | "none";
  mainAccords: string[];
  similar: Array<{ name: string; relationship: string }>;
  alternativeResearchStatus?: string;
};

function parseFlatNotes(desc: string): string[] {
  const m = desc.match(
    /(?:Key\s+Notes|Fragrance\s+Notes|Scent\s+Notes|Olfactory\s+Notes|Notes|Ingredients)\s*[:\-–]\s*([^\n.;]{4,180})/i,
  );
  if (!m) return [];
  return [
    ...new Set(
      m[1]
        .split(/,|،|•|\band\b|\|/i)
        .map((s) => s.replace(/[.();:]/g, "").trim())
        .filter((s) => s.length >= 2 && s.length <= 34 && !/^\d+$/.test(s)),
    ),
  ].slice(0, 12);
}

function parseParfumoNotesSet(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/data-nt="[tmbn]"[^>]*>[\s\S]{0,400}?alt="([^"]+)"/g)) {
    const n = m[1].trim().toLowerCase();
    if (n && n.length <= 36) out.add(n);
  }
  return [...out];
}

async function main() {
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Fragrance[];
  const refs = JSON.parse(
    await readFile("data/reference-fragrances/references.json", "utf8"),
  ) as Array<{ id: string; nameEn: string }>;

  // 1. Extract flatNotes where pyramid is unavailable
  let flatNotesAdded = 0;
  for (const f of frags) {
    const hasPyramid =
      f.notes.top.length > 0 || f.notes.middle.length > 0 || f.notes.base.length > 0;
    if (hasPyramid) {
      f.notesMode = "pyramid";
      continue;
    }
    if (f.descriptionEn) {
      const fn = parseFlatNotes(f.descriptionEn);
      if (fn.length >= 2) {
        f.flatNotes = fn;
        f.notesMode = "flat";
        flatNotesAdded += 1;
        continue;
      }
    }
    f.notesMode = "none";
  }

  // 2. Load reference notes from cached Parfumo HTMLs
  const parfumoFiles = new Set(await readdir(".cache/parfumo"));
  const refNotes = new Map<string, Set<string>>();
  for (const r of refs) {
    const fn = `perf_${r.id.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80)}.html`;
    if (parfumoFiles.has(fn)) {
      const html = await readFile(`.cache/parfumo/${fn}`, "utf8");
      const ns = parseParfumoNotesSet(html);
      if (ns.length >= 3) refNotes.set(r.nameEn, new Set(ns));
    }
  }

  // 3. Compute candidate scent profile similarities using verified notes
  const candidates: Array<{
    arabianId: string;
    brand: string;
    nameEn: string;
    candidateRef: string;
    jaccard: number;
    sharedNotes: string[];
  }> = [];

  for (const f of frags) {
    if (f.similar.length > 0) continue;
    const fNotes = new Set(
      [...f.notes.top, ...f.notes.middle, ...f.notes.base, ...(f.flatNotes || [])].map((s) =>
        s.toLowerCase(),
      ),
    );
    if (fNotes.size < 4) continue;

    let bestRef = "";
    let bestScore = 0;
    let bestShared: string[] = [];

    for (const [rName, rSet] of refNotes.entries()) {
      const shared = [...fNotes].filter((n) => rSet.has(n));
      if (shared.length < 3) continue;
      const union = new Set([...fNotes, ...rSet]).size;
      const jaccard = Number((shared.length / union).toFixed(3));
      if (jaccard > bestScore) {
        bestScore = jaccard;
        bestRef = rName;
        bestShared = shared;
      }
    }

    if (bestScore >= 0.35 && bestRef) {
      candidates.push({
        arabianId: f.id,
        brand: f.brand,
        nameEn: f.nameEn,
        candidateRef: bestRef,
        jaccard: bestScore,
        sharedNotes: bestShared,
      });
    }
  }

  candidates.sort((a, b) => b.jaccard - a.jaccard);

  await writeFile(
    "data/fragrances/fragrances.json",
    JSON.stringify(frags, null, 2),
    "utf8",
  );
  await writeFile(
    "reports/alternative-candidates.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        referenceProfilesWithNotes: refNotes.size,
        candidatesFound: candidates.length,
        note: "Ranked by verified note Jaccard similarity (>= 0.35, >= 3 shared notes) to prioritize human/source verification; NOT treated as confirmed inspiration claims.",
        items: candidates.slice(0, 250),
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log({
    flatNotesAdded,
    totalWithPyramid: frags.filter((f) => f.notesMode === "pyramid").length,
    totalWithFlatNotes: frags.filter((f) => f.notesMode === "flat").length,
    referenceProfilesWithNotes: refNotes.size,
    alternativeCandidatesFound: candidates.length,
  });
}

main();
