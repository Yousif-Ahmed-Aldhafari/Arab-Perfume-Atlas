import { readFile, writeFile } from "node:fs/promises";

type Fragrance = {
  id: string;
  brand: string;
  nameEn: string;
  similar: Array<{
    name: string;
    priceLabel: string | null;
    relationship: "official-inspiration" | "commonly-reported" | "similar-profile";
    status: "verified" | "unverified";
    sources: string[];
  }>;
  alternativeResearchStatus?: string;
  [k: string]: unknown;
};

type Reference = {
  id: string;
  nameEn: string;
  brandEn: string;
  imageLocalPath: string | null;
  [k: string]: unknown;
};

type Relationship = {
  arabianFragranceId: string;
  referenceFragranceId: string;
  relationship: string;
  status: string;
  sources: string[];
};

const VALID_HOUSE_OR_FRAGRANCE_RE =
  /\b(creed|tom ford|dior|chanel|ysl|yves saint laurent|parfums de marly|pdm|xerjoff|kilian|initio|maison francis kurkdjian|mfk|roja|nishane|mancera|montale|jean paul gaultier|jpg|armani|givenchy|bvlgari|paco rabanne|maison margiela|burberry|prada|bdk|ex nihilo|lancome|lancôme|gucci|versace|valentino|hermes|hermès|le labo|byredo|penhaligon|diptyque|amouage|aventus|baccarat|delina|sauvage|layton|haltane|althair|oud wood|tobacco vanille|lost cherry|angels share|erba pura|naxos|imagination|tygar|grand soir|interlude|green irish tweed|silver mountain|santal 33|ombre nomade|gentleman|libre|black opium|la vie est belle|good girl|scandal|invictus|1 million|eros|dylan blue|acqua di gio|my way|l'interdit|angel|alien|terre d'hermes|bleu de chanel|allure|sauvage elixir|hacivat|ani|babycat|tuxedo|jazz club|by the fireplace|valaya|paragon|side effect|oud for greatness|absolute aphrodisiac|blanche|gypsy water|bal d'afrique|portrait of a lady|black afgano|megamare|kirke|ganymede|gris charnel|bianco latte|vanilla 28|love don't be shy|khamrah|club de nuit)\b/i;

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function main() {
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Fragrance[];
  const refs = JSON.parse(
    await readFile("data/reference-fragrances/references.json", "utf8"),
  ) as Reference[];
  const existingRels = JSON.parse(
    await readFile("data/relationships/alternatives.json", "utf8"),
  ) as Relationship[];

  const existingRelFragIds = new Set(existingRels.map((r) => r.arabianFragranceId));
  const refByName = new Map(refs.map((r) => [r.nameEn.toLowerCase(), r]));
  const refIds = new Set(refs.map((r) => r.id));

  let keptLegacy = 0;
  let keptValidNew = 0;
  let purgedFalsePositives = 0;
  let addedRefs = 0;
  const purgedSamples: Array<{ id: string; badName: string }> = [];
  const validNewSamples: Array<{ id: string; refName: string }> = [];

  const canonicalRels: Relationship[] = [];

  for (const f of frags) {
    if (!f.similar || f.similar.length === 0) continue;

    if (existingRelFragIds.has(f.id)) {
      keptLegacy += 1;
      for (const s of f.similar) {
        const ref = refByName.get(s.name.toLowerCase());
        if (ref) {
          canonicalRels.push({
            arabianFragranceId: f.id,
            referenceFragranceId: ref.id,
            relationship: s.relationship,
            status: s.status,
            sources: s.sources || [],
          });
        }
      }
      continue;
    }

    const s = f.similar[0];
    const isRef =
      refByName.has(s.name.toLowerCase()) ||
      VALID_HOUSE_OR_FRAGRANCE_RE.test(s.name);

    if (!isRef) {
      purgedFalsePositives += 1;
      if (purgedSamples.length < 30) {
        purgedSamples.push({ id: f.id, badName: s.name });
      }
      f.similar = [];
      f.alternativeResearchStatus = "researched-no-match";
      continue;
    }

    keptValidNew += 1;
    validNewSamples.push({ id: f.id, refName: s.name });

    let ref = refByName.get(s.name.toLowerCase());
    if (!ref) {
      let refId = slugify(s.name);
      if (refIds.has(refId)) {
        let i = 2;
        while (refIds.has(`${refId}-${i}`)) i += 1;
        refId = `${refId}-${i}`;
      }
      ref = {
        id: refId,
        nameEn: s.name,
        brandEn: s.name.split(" ")[0],
        imageLocalPath: null,
      };
      refs.push(ref);
      refByName.set(s.name.toLowerCase(), ref);
      refIds.add(refId);
      addedRefs += 1;
    }

    canonicalRels.push({
      arabianFragranceId: f.id,
      referenceFragranceId: ref.id,
      relationship: s.relationship,
      status: s.status,
      sources: s.sources || [],
    });
  }

  await writeFile(
    "data/fragrances/fragrances.json",
    JSON.stringify(frags, null, 2),
    "utf8",
  );
  await writeFile(
    "data/reference-fragrances/references.json",
    JSON.stringify(refs, null, 2),
    "utf8",
  );
  await writeFile(
    "data/relationships/alternatives.json",
    JSON.stringify(canonicalRels, null, 2),
    "utf8",
  );

  const report = {
    reconciledAt: new Date().toISOString(),
    keptLegacyRelationships: keptLegacy,
    keptValidNewRelationships: keptValidNew,
    purgedMarketingFalsePositives: purgedFalsePositives,
    addedReferenceFragrances: addedRefs,
    canonicalRelationshipsCount: canonicalRels.length,
    fragrancesWithSimilarCount: frags.filter((f) => f.similar?.length > 0).length,
    totalReferenceFragrances: refs.length,
    purgedSamples,
    validNewSamples,
  };

  await writeFile(
    "reports/relationship-reconciliation.json",
    JSON.stringify(report, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(report, null, 2));
}

main();
