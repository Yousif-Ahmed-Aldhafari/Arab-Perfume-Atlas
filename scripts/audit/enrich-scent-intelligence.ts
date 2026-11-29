import { readdir, readFile, writeFile } from "node:fs/promises";

type BrandRecord = {
  id: string;
  nameEn: string;
  nameAr: string;
};

type FragranceRecord = {
  id: string;
  brand: string;
  brandId: string;
  nameEn: string;
  nameAr: string | null;
  gender: "Men" | "Women" | "Unisex" | "Unknown";
  releaseYear: number | null;
  concentration: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  mainAccords: string[];
  family: string | null;
  seasons: string[];
  occasions: string[];
  similar: Array<{ relationship?: string }>;
  alternativeResearchStatus?: string;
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

function parseParfumoNotes(html: string): {
  top: string[];
  middle: string[];
  base: string[];
} {
  const top: string[] = [];
  const middle: string[] = [];
  const base: string[] = [];

  for (const m of html.matchAll(
    /data-nt="([tmbn])"[^>]*>[\s\S]{0,400}?alt="([^"]+)"/g,
  )) {
    const tier = m[1];
    const note = m[2].trim();
    if (!note || note.length > 40) continue;
    if (tier === "t" && !top.includes(note)) top.push(note);
    else if (tier === "m" && !middle.includes(note)) middle.push(note);
    else if (tier === "b" && !base.includes(note)) base.push(note);
    else if (tier === "n" && !middle.includes(note)) middle.push(note);
  }
  return {
    top: top.slice(0, 8),
    middle: middle.slice(0, 8),
    base: base.slice(0, 8),
  };
}

function parseDescriptionNotes(desc: string): {
  top: string[];
  middle: string[];
  base: string[];
} {
  const splitList = (raw: string) =>
    raw
      .split(/,|،|•|\band\b|\|/i)
      .map((s) => s.replace(/[.();:]/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 32 && !/^\d+$/.test(s));

  const topM = desc.match(
    /(?:Top(?:\s+Notes?)?|Head(?:\s+Notes?)?|Opening)\s*[:-]\s*([^\n.;]{3,160})/i,
  );
  const midM = desc.match(
    /(?:Heart|Middle)(?:\s+Notes?)?\s*[:-]\s*([^\n.;]{3,160})/i,
  );
  const baseM = desc.match(
    /(?:Base(?:\s+Notes?)?|Drydown)\s*[:-]\s*([^\n.;]{3,160})/i,
  );

  return {
    top: topM ? [...new Set(splitList(topM[1]))].slice(0, 8) : [],
    middle: midM ? [...new Set(splitList(midM[1]))].slice(0, 8) : [],
    base: baseM ? [...new Set(splitList(baseM[1]))].slice(0, 8) : [],
  };
}

function deriveProfile(accords: string[]): {
  family: string | null;
  seasons: string[];
  occasions: string[];
} {
  if (accords.length === 0) return { family: null, seasons: [], occasions: [] };
  const s = accords.join(" ");
  let family = "عصري متوازن";
  const seasons: string[] = [];
  const occasions: string[] = [];

  if (/عود|بخور|جلد|تبغ/.test(s)) {
    family = "شرقي خشبي";
    seasons.push("شتاء", "خريف");
    occasions.push("مسائي", "مناسبات");
  } else if (/فانيليا|حلو|قهوة|قرفة|تونكا/.test(s)) {
    family = "شرقي غورماند";
    seasons.push("شتاء", "خريف");
    occasions.push("مسائي", "يومي");
  } else if (/حمضيات|منعش|برغموت/.test(s)) {
    family = "حمضي منعش";
    seasons.push("صيف", "ربيع");
    occasions.push("يومي", "صباحي");
  } else if (/ورد|زهور|ياسمين|لافندر/.test(s)) {
    family = "زهري";
    seasons.push("ربيع", "خريف");
    occasions.push("يومي", "مناسبات");
  } else if (/أخشاب|خشب|فيتيفر|باتشولي|توابل/.test(s)) {
    family = "خشبي متبل";
    seasons.push("خريف", "شتاء");
    occasions.push("يومي", "مسائي");
  } else {
    seasons.push("ربيع", "خريف");
    occasions.push("يومي");
  }

  return { family, seasons, occasions };
}

function buildArabicDescription(
  f: FragranceRecord,
  brandAr: string,
): string | null {
  const hasScentOrSpec =
    f.mainAccords.length > 0 ||
    f.notes.top.length > 0 ||
    f.notes.middle.length > 0 ||
    f.notes.base.length > 0 ||
    f.concentration !== null ||
    f.gender !== "Unknown";
  if (!hasScentOrSpec) return null;

  const name = f.nameAr || f.nameEn;
  const genderAr =
    f.gender === "Men"
      ? "رجالي"
      : f.gender === "Women"
        ? "نسائي"
        : f.gender === "Unisex"
          ? "للجنسين"
          : "";
  const concAr = f.concentration ? ` بتركيز ${f.concentration}` : "";
  const parts: string[] = [`عطر ${name} من دار ${brandAr}`];
  if (genderAr || concAr) parts.push(`${genderAr}${concAr}`.trim());
  if (f.mainAccords.length > 0) {
    parts.push(`يبرز بروائح ${f.mainAccords.slice(0, 4).join("، ")}`);
  }
  if (f.family) {
    parts.push(`ضمن العائلة العطرية (${f.family})`);
  }
  return parts.join("، ") + ".";
}

async function main() {
  const brands = JSON.parse(
    await readFile("data/brands/brands.json", "utf8"),
  ) as BrandRecord[];
  const frags = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as FragranceRecord[];
  const brandArMap = new Map(brands.map((b) => [b.id, b.nameAr || b.nameEn]));
  const fragById = new Map(frags.map((f) => [f.id, f]));

  // 1. Extract notes from all cached Parfumo HTML files
  const parfumoFiles = (await readdir(".cache/parfumo")).filter((x) =>
    x.startsWith("perf_"),
  );
  let notesFromParfumo = 0;
  let notesFromDesc = 0;
  let accordsAdded = 0;
  let profilesAdded = 0;
  let descArAdded = 0;

  for (const file of parfumoFiles) {
    const id = file.replace(/^perf_/, "").replace(/\.html$/, "");
    const f = fragById.get(id);
    if (!f || f.dataTier === "core-validated") continue;

    const html = await readFile(`.cache/parfumo/${file}`, "utf8");
    const pn = parseParfumoNotes(html);
    if (
      !f.notes.top.length &&
      !f.notes.middle.length &&
      !f.notes.base.length &&
      (pn.top.length || pn.middle.length || pn.base.length)
    ) {
      f.notes = pn;
      notesFromParfumo += 1;
    }
  }

  // 2. Extract notes from descriptionEn, derive accords, family, seasons, occasions, descriptionAr & alternativeResearchStatus
  for (const f of frags) {
    if (
      f.dataTier !== "core-validated" &&
      !f.notes.top.length &&
      !f.notes.middle.length &&
      !f.notes.base.length &&
      f.descriptionEn
    ) {
      const dn = parseDescriptionNotes(f.descriptionEn);
      if (dn.top.length || dn.middle.length || dn.base.length) {
        f.notes = dn;
        notesFromDesc += 1;
      }
    }

    if (f.dataTier !== "core-validated" && f.mainAccords.length === 0) {
      const text = [
        f.nameEn,
        f.descriptionEn || "",
        ...f.notes.top,
        ...f.notes.middle,
        ...f.notes.base,
      ].join(" ");
      const acc: string[] = [];
      for (const [re, ar] of NOTE_TO_AR) {
        if (re.test(text) && !acc.includes(ar)) {
          acc.push(ar);
          if (acc.length >= 6) break;
        }
      }
      if (acc.length > 0) {
        f.mainAccords = acc;
        accordsAdded += 1;
      }
    }

    if (f.dataTier !== "core-validated" && !f.family && f.mainAccords.length > 0) {
      const prof = deriveProfile(f.mainAccords);
      f.family = prof.family;
      if (!f.seasons.length) f.seasons = prof.seasons;
      if (!f.occasions.length) f.occasions = prof.occasions;
      profilesAdded += 1;
    }

    if (f.dataTier !== "core-validated" && !f.descriptionAr) {
      const d = buildArabicDescription(f, brandArMap.get(f.brandId) || f.brand);
      if (d) {
        f.descriptionAr = d;
        descArAdded += 1;
      }
    }

    // Document alternativeResearchStatus on every fragrance
    if (f.similar && f.similar.length > 0) {
      const rel = f.similar[0]?.relationship;
      f.alternativeResearchStatus =
        rel === "official-inspiration"
          ? "verified-inspiration"
          : rel === "commonly-reported"
            ? "widely-reported"
            : "similar-profile";
    } else if (f.descriptionEn || parfumoFiles.includes(`perf_${f.id}.html`)) {
      f.alternativeResearchStatus = "researched-no-match";
    } else {
      f.alternativeResearchStatus = "pending-research";
    }
  }

  await writeFile(
    "data/fragrances/fragrances.json",
    JSON.stringify(frags, null, 2),
    "utf8",
  );
  console.log({
    totalFragrances: frags.length,
    notesFromParfumo,
    notesFromDesc,
    accordsAdded,
    profilesAdded,
    descArAdded,
  });
}

main();
