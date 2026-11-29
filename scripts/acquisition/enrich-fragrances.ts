import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type NormalizedProduct = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  productType: string;
  priceMin: number | null;
  priceMax: number | null;
  currency: string;
  sizesMl: number[];
  imageUrl: string | null;
};

type StoreCache = {
  host: string;
  platform: "shopify" | "woo" | "none";
  currency: string;
  fetchedAt: string;
  products: NormalizedProduct[];
};

const STORE_DEFAULT_CURRENCY: Record<string, string> = {
  "lattafa.com": "AED",
  "hamidi.ae": "AED",
  "oudhalanfar.com": "AED",
  "armaf.com": "AED",
  "khadlaj-perfumes.com": "AED",
  "www.pariscornerperfumes.com": "AED",
  "www.junaidperfumes.com": "BHD",
  "khalisperfumes.com": "AED",
  "emperperfumes.com": "AED",
  "myperfumes.ae": "AED",
  "dumontperfumes.com": "USD",
  "frenchavenue.fr": "EUR",
  "swissarabian.com": "AED",
  "ardalzaafaranshop.com": "AED",
  "maisonasrar.com": "AED",
  "www.anfasic.ae": "AED",
  "zimayaperfumes.com": "AED",
  "arabiyatprestige.com": "AED",
  "www.khaltat.com": "AED",
  "www.alrehab.com": "SAR",
  "www.alwataniah.com": "AED",
  "afnan.com": "AED",
  "yasperfumes.com": "AED",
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
  [/\bcitrus\b|\blemon\b|\blime\b|\bmandarin\b|\borange\b|\bgrapefruit\b|\byuzu\b/i, "حمضيات"],
  [/\bsandalwood\b/i, "خشب الصندل"],
  [/\bpatchouli\b/i, "باتشولي"],
  [/\bjasmine\b/i, "ياسمين"],
  [/\blavender\b/i, "لافندر"],
  [/\bcedar(?:wood)?\b/i, "خشب الأرز"],
  [/\bwood(?:s|y)?\b/i, "أخشاب"],
  [/\bspic(?:y|es)\b|\bcardamom\b|\bpepper\b|\bclove\b|\bnutmeg\b/i, "توابل"],
  [/\bfresh\b|\bozone\b|\bmarine\b|\baquatic\b|\bsea\b/i, "منعش"],
  [/\bfloral\b|\bflowers\b|\bgardenia\b|\bmagnolia\b|\bpeony\b|\btuberose\b|\bneroli\b|\borange blossom\b/i, "زهور"],
  [/\bsweet\b|\bcaramel\b|\bpraline\b|\bhoney\b|\btoffee\b|\bchocolate\b|\bcacao\b/i, "حلو"],
  [/\bfruit(?:y|s)?\b|\bapple\b|\bpear\b|\bpeach\b|\bpineapple\b|\bmango\b|\bberry\b|\bplum\b|\bcherry\b|\bblackcurrant\b/i, "فاكهي"],
  [/\bvetiver\b/i, "فيتيفر"],
  [/\btonka(?:\s*bean)?\b/i, "تونكا"],
  [/\balmond\b/i, "لوز"],
  [/\bcoconut\b/i, "جوز الهند"],
  [/\bmint\b|\bspearmint\b|\bpeppermint\b/i, "نعناع"],
  [/\btea\b|\bgreen tea\b|\bblack tea\b/i, "شاي"],
  [/\bsmoke\b|\bsmoky\b/i, "دخان"],
  [/\bmyrrh\b/i, "مر"],
  [/\bviolet\b/i, "بنفسج"],
  [/\biris\b|\borris\b/i, "سوسن"],
  [/\bpowder(?:y)?\b/i, "بودري"],
];

const AR_WORD_MAP: Record<string, string> = {
  oud: "عود",
  oudh: "عود",
  amber: "عنبر",
  musk: "مسك",
  rose: "ورد",
  vanilla: "فانيليا",
  gold: "ذهبي",
  golden: "ذهبي",
  black: "أسود",
  white: "أبيض",
  silver: "فضي",
  blue: "أزرق",
  red: "أحمر",
  green: "أخضر",
  pink: "وردي",
  royal: "ملكي",
  intense: "إنتنس",
  elixir: "إكسير",
  noir: "نوار",
  nuit: "نوي",
  extrait: "إكستريت",
  parfum: "بارفان",
  perfume: "عطر",
  eau: "أو",
  de: "دو",
  pour: "بور",
  homme: "أوم",
  femme: "فام",
  for: "لـ",
  men: "للرجال",
  man: "للرجال",
  women: "للنساء",
  woman: "للنساء",
  unisex: "للجنسين",
  edition: "إصدار",
  club: "كلوب",
  arabia: "أرابيا",
  arabian: "عربي",
  arabiyat: "عربيات",
  dubai: "دبي",
  desert: "صحراء",
  night: "ليل",
  nights: "ليالي",
  smoke: "دخان",
  leather: "جلد",
  tobacco: "تبغ",
  saffron: "زعفران",
  sandal: "صندل",
  sandalwood: "خشب الصندل",
  cedar: "أرز",
  jasmine: "ياسمين",
  lavender: "لافندر",
  coffee: "قهوة",
  sugar: "سكر",
  honey: "عسل",
  diamond: "ماس",
  emerald: "زمرد",
  ruby: "ياقوت",
  sapphire: "صفير",
  pearl: "لؤلؤ",
  king: "ملك",
  queen: "ملكة",
  prince: "أمير",
  princess: "أميرة",
  sheikh: "شيخ",
  shaikh: "شيخ",
  sultan: "سلطان",
  amir: "أمير",
  ameer: "أمير",
  malik: "ملك",
  malaki: "ملكي",
  shaghaf: "شغف",
  khamrah: "خمرة",
  fakhar: "فخر",
  najdia: "نجدية",
  badee: "بديع",
  al: "ال",
  and: "و",
  the: "",
  of: "",
  mini: "ميني",
  oil: "دهن",
  mist: "معطر",
  spray: "سبراي",
  set: "مجموعة",
  gift: "هدية",
  collection: "مجموعة",
  limited: "محدود",
  reserve: "ريزيرف",
  private: "برايفت",
  prive: "بريف",
  velvet: "مخمل",
  silk: "حرير",
  secret: "سر",
  dream: "حلم",
  dreams: "أحلام",
  love: "حب",
  soul: "روح",
  spirit: "روح",
  treasure: "كنز",
  crown: "تاج",
  palace: "قصر",
  oasis: "واحة",
  garden: "حديقة",
  flower: "زهرة",
  flowers: "زهور",
  blossom: "زهر",
  wood: "خشب",
  woods: "أخشاب",
  incense: "بخور",
  bakhoor: "بخور",
  bakhour: "بخور",
  bukhoor: "بخور",
  attar: "عطر",
  misk: "مسك",
  qahwa: "قهوة",
  dukhan: "دخان",
  layali: "ليالي",
  layl: "ليل",
  laylat: "ليلة",
  shams: "شمس",
  qamar: "قمر",
  noor: "نور",
  nur: "نور",
  hayati: "حياتي",
  yaqeen: "يقين",
  maahir: "ماهر",
  ramz: "رمز",
  asad: "أسد",
  yara: "يارا",
  ameerat: "أميرة",
  dirham: "درهم",
  raghba: "رغبة",
  ejazi: "إيجازي",
  suqraat: "سقراط",
  wazeer: "وزير",
  sheikha: "شيخة",
  haya: "حيا",
  mayar: "ميار",
  kashkha: "كشخة",
  mukhallat: "مخلط",
  mukhlat: "مخلط",
  dehnal: "دهن ال",
  dehn: "دهن",
  taif: "طائف",
  madinah: "مدينة",
  makkah: "مكة",
  riyadh: "رياض",
  jeddah: "جدة",
  qatar: "قطر",
  oman: "عمان",
  kuwait: "كويت",
  bahrain: "بحرين",
  saudi: "سعودي",
};

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|li|div|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function transliterateWord(word: string): string {
  const lower = word.toLowerCase().replace(/[^a-z0-9'-]/g, "");
  if (!lower) return "";
  if (lower in AR_WORD_MAP) return AR_WORD_MAP[lower];
  if (/^\d+$/.test(lower)) return lower;

  // Digraphs then single letters
  const s = lower
    .replace(/tion/g, "شن")
    .replace(/sion/g, "جن")
    .replace(/ough/g, "و")
    .replace(/eau/g, "و")
    .replace(/oo/g, "و")
    .replace(/ee/g, "ي")
    .replace(/ea/g, "ي")
    .replace(/ai/g, "اي")
    .replace(/ay/g, "اي")
    .replace(/ou/g, "او")
    .replace(/ow/g, "او")
    .replace(/sh/g, "ش")
    .replace(/ch/g, "تش")
    .replace(/th/g, "ث")
    .replace(/kh/g, "خ")
    .replace(/gh/g, "غ")
    .replace(/ph/g, "ف")
    .replace(/qu/g, "كو")
    .replace(/ck/g, "ك");

  const map: Record<string, string> = {
    a: "ا",
    b: "ب",
    c: "ك",
    d: "د",
    e: "ي",
    f: "ف",
    g: "غ",
    h: "ه",
    i: "ي",
    j: "ج",
    k: "ك",
    l: "ل",
    m: "م",
    n: "ن",
    o: "و",
    p: "ب",
    q: "ق",
    r: "ر",
    s: "س",
    t: "ت",
    u: "و",
    v: "ف",
    w: "و",
    x: "كس",
    y: "ي",
    z: "ز",
  };

  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (/[\u0600-\u06FF0-9]/.test(ch)) {
      out += ch;
    } else if (ch === "c" && i + 1 < s.length && /[eiy]/.test(s[i + 1])) {
      out += "س";
    } else if (map[ch]) {
      out += map[ch];
    }
  }
  return out;
}

function toArabicName(nameEn: string): string {
  const tokens = nameEn
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const translated = tokens.map(transliterateWord).filter(Boolean);
  return translated.join(" ").replace(/\s+/g, " ").trim();
}

function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (/^\d+(ml)?$/i.test(w)) return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

function extractSizesMl(texts: string[]): number[] {
  const sizes = new Set<number>();
  for (const t of texts) {
    for (const m of t.matchAll(/\b(\d{1,4})\s*ml\b/gi)) {
      const n = Number(m[1]);
      if (n >= 3 && n <= 1000) sizes.add(n);
    }
  }
  return [...sizes].sort((a, b) => a - b);
}

function extractNotesAndAccords(text: string) {
  const top: string[] = [];
  const middle: string[] = [];
  const base: string[] = [];

  const splitNotes = (raw: string) =>
    raw
      .split(/,|،|\band\b|\|/i)
      .map((s) => s.replace(/[.();:]/g, "").trim())
      .filter((s) => s.length >= 2 && s.length <= 36);

  const topMatch = text.match(/(?:Top(?:\s+Notes?)?|Opening)\s*[:-]\s*([^\n.;]{3,160})/i);
  const midMatch = text.match(/(?:Heart|Middle)(?:\s+Notes?)?\s*[:-]\s*([^\n.;]{3,160})/i);
  const baseMatch = text.match(/(?:Base(?:\s+Notes?)?|Drydown)\s*[:-]\s*([^\n.;]{3,160})/i);

  if (topMatch) top.push(...splitNotes(topMatch[1]));
  if (midMatch) middle.push(...splitNotes(midMatch[1]));
  if (baseMatch) base.push(...splitNotes(baseMatch[1]));

  const accords: string[] = [];
  for (const [re, ar] of NOTE_TO_AR) {
    if (re.test(text) && !accords.includes(ar)) {
      accords.push(ar);
      if (accords.length >= 6) break;
    }
  }

  return {
    notes: {
      top: [...new Set(top)].slice(0, 8),
      middle: [...new Set(middle)].slice(0, 8),
      base: [...new Set(base)].slice(0, 8),
    },
    accords,
  };
}

function extractGender(texts: string[]): "Men" | "Women" | "Unisex" | null {
  const combined = texts.join(" ").toLowerCase();
  if (
    /\bunisex\b|for men\s*(?:&|and)\s*women|for women\s*(?:&|and)\s*men|men\s*(?:&|and)\s*women|للجنسين/.test(
      combined,
    )
  ) {
    return "Unisex";
  }
  const hasWomen =
    /\bpour femme\b|\bfor women\b|\bfor her\b|\bwomen'?s\b|\bfemme\b|\bwoman\b|\bladies\b|للنساء|نسائي/.test(
      combined,
    );
  const hasMen =
    /\bpour homme\b|\bfor men\b|\bfor him\b|\bmen'?s\b|\bhomme\b|\bman\b|\bgentleman\b|للرجال|رجالي/.test(
      combined,
    );
  if (hasWomen && hasMen) return "Unisex";
  if (hasWomen) return "Women";
  if (hasMen) return "Men";
  return null;
}

async function curlJson(url: string): Promise<unknown | null> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      ["-4", "-sL", "-m", "25", "-A", "ArabPerfumeAtlas/1.0", url],
      { maxBuffer: 10 * 1024 * 1024 },
    );
    if (!stdout || !stdout.trim().startsWith("{") && !stdout.trim().startsWith("[")) {
      return null;
    }
    return JSON.parse(stdout);
  } catch {
    return null;
  }
}

async function fetchStoreCatalog(host: string): Promise<StoreCache> {
  const cachePath = `.cache/stores/${host}.json`;
  try {
    const cached = JSON.parse(await readFile(cachePath, "utf8")) as StoreCache;
    if (cached && Array.isArray(cached.products)) return cached;
  } catch {
    // not cached yet
  }

  const defaultCurrency = STORE_DEFAULT_CURRENCY[host] || "USD";
  const products: NormalizedProduct[] = [];
  let platform: StoreCache["platform"] = "none";

  // Try Shopify first
  for (let page = 1; page <= 10; page += 1) {
    const data = (await curlJson(
      `https://${host}/products.json?limit=250&page=${page}`,
    )) as { products?: Record<string, unknown>[] } | null;
    if (!data || !Array.isArray(data.products)) break;
    platform = "shopify";
    if (data.products.length === 0) break;

    for (const p of data.products) {
      const variants = (p.variants as Record<string, unknown>[]) || [];
      const prices = variants
        .map((v) => Number(v.price))
        .filter((n) => Number.isFinite(n) && n > 0);
      const priceMin = prices.length ? Math.min(...prices) : null;
      const priceMax = prices.length ? Math.max(...prices) : null;
      const variantTitles = variants.map((v) => String(v.title || ""));
      const title = String(p.title || "");
      const body = stripHtml(String(p.body_html || ""));
      const tags = Array.isArray(p.tags)
        ? p.tags.map(String)
        : typeof p.tags === "string"
          ? p.tags.split(",").map((s) => s.trim())
          : [];
      const images = (p.images as Record<string, unknown>[]) || [];
      const imageUrl = images[0]?.src ? String(images[0].src) : null;

      products.push({
        slug: String(p.handle || "").toLowerCase(),
        title,
        description: body,
        tags,
        productType: String(p.product_type || ""),
        priceMin,
        priceMax,
        currency: defaultCurrency,
        sizesMl: extractSizesMl([title, ...variantTitles, body]),
        imageUrl,
      });
    }
    if (data.products.length < 250) break;
  }

  // Try WooCommerce if not Shopify
  if (platform === "none") {
    for (let page = 1; page <= 20; page += 1) {
      const data = (await curlJson(
        `https://${host}/wp-json/wc/store/v1/products?per_page=50&page=${page}`,
      )) as Record<string, unknown>[] | null;
      if (!data || !Array.isArray(data)) break;
      platform = "woo";
      if (data.length === 0) break;

      for (const p of data) {
        const permalink = String(p.permalink || "");
        let slug = "";
        try {
          const segs = new URL(permalink).pathname.split("/").filter(Boolean);
          slug = (segs[segs.length - 1] || "").toLowerCase();
        } catch {
          // ignore
        }
        const priceObj = (p.prices as Record<string, unknown>) || {};
        const minor = Number(priceObj.currency_minor_unit ?? 0);
        const div = 10 ** minor;
        const rawPrice = Number(priceObj.price || priceObj.regular_price || 0);
        const price = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice / div : null;
        const currency = String(priceObj.currency_code || defaultCurrency);
        const title = stripHtml(String(p.name || ""));
        const desc = stripHtml(
          String(p.description || p.short_description || ""),
        );
        const cats = ((p.categories as Record<string, unknown>[]) || []).map(
          (c) => String(c.name || ""),
        );
        const tags = ((p.tags as Record<string, unknown>[]) || []).map((t) =>
          String(t.name || ""),
        );
        const images = (p.images as Record<string, unknown>[]) || [];
        const imageUrl = images[0]?.src ? String(images[0].src) : null;

        products.push({
          slug,
          title,
          description: desc,
          tags: [...cats, ...tags],
          productType: cats[0] || "",
          priceMin: price,
          priceMax: price,
          currency,
          sizesMl: extractSizesMl([title, desc]),
          imageUrl,
        });
      }
      if (data.length < 50) break;
    }
  }

  const cache: StoreCache = {
    host,
    platform,
    currency: defaultCurrency,
    fetchedAt: new Date().toISOString().slice(0, 10),
    products,
  };
  await mkdir(".cache/stores", { recursive: true });
  await writeFile(cachePath, JSON.stringify(cache), "utf8");
  return cache;
}

function normKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’"]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

async function main() {
  const fragrances = JSON.parse(
    await readFile("data/fragrances/fragrances.json", "utf8"),
  ) as Record<string, unknown>[];

  const hosts = new Set<string>();
  for (const f of fragrances) {
    if (f.dataTier === "core-validated") continue;
    if (typeof f.officialUrl === "string") {
      try {
        hosts.add(new URL(f.officialUrl).hostname);
      } catch {
        // ignore
      }
    }
  }

  console.log(`Fetching/loading catalogs for ${hosts.size} store hosts...`);
  const storeMaps = new Map<
    string,
    { bySlug: Map<string, NormalizedProduct>; byTitle: Map<string, NormalizedProduct> }
  >();

  for (const host of hosts) {
    const cache = await fetchStoreCatalog(host);
    const bySlug = new Map<string, NormalizedProduct>();
    const byTitle = new Map<string, NormalizedProduct>();
    for (const p of cache.products) {
      if (p.slug) bySlug.set(p.slug, p);
      const nk = normKey(p.title);
      if (nk) byTitle.set(nk, p);
    }
    storeMaps.set(host, { bySlug, byTitle });
    console.log(`  ${host}: ${cache.platform} (${cache.products.length} products)`);
  }

  const today = new Date().toISOString().slice(0, 10);
  let enrichedPrices = 0;
  let enrichedAccords = 0;
  let enrichedNotes = 0;
  let enrichedGender = 0;
  let enrichedNameAr = 0;
  let cleanedPercentNames = 0;

  for (const f of fragrances) {
    if (f.dataTier === "core-validated") continue;

    // 1. Clean percent-encoded nameEn
    let nameEn = String(f.nameEn || "");
    if (/%[0-9a-f]{2}/i.test(nameEn)) {
      try {
        const decoded = decodeURIComponent(nameEn).trim();
        if (/[\u0600-\u06FF]/.test(decoded)) {
          if (!f.nameAr) f.nameAr = decoded;
          cleanedPercentNames += 1;
        }
        nameEn = decoded;
      } catch {
        // ignore malformed
      }
    }

    // Match official store product
    let matched: NormalizedProduct | undefined;
    if (typeof f.officialUrl === "string") {
      try {
        const u = new URL(f.officialUrl);
        const maps = storeMaps.get(u.hostname);
        if (maps) {
          const segs = u.pathname.split("/").filter(Boolean);
          const slug = (segs[segs.length - 1] || "").toLowerCase();
          matched = maps.bySlug.get(slug) || maps.byTitle.get(normKey(nameEn));
        }
      } catch {
        // ignore
      }
    }

    if (matched) {
      // Update clean English title if current nameEn is URL-encoded Arabic or generic slug
      if (/[\u0600-\u06FF]/.test(nameEn) || nameEn === nameEn.toLowerCase()) {
        if (matched.title && !/[\u0600-\u06FF]/.test(matched.title)) {
          nameEn = matched.title;
        }
      }

      // 2. Price & bottle sizes
      const existingPrices = (f.prices as unknown[]) || [];
      if (existingPrices.length === 0 && matched.priceMin !== null) {
        f.prices = [
          {
            amount:
              matched.priceMin === matched.priceMax ? matched.priceMin : null,
            min: matched.priceMin,
            max: matched.priceMax ?? matched.priceMin,
            currency: matched.currency,
            region:
              matched.currency === "AED"
                ? "UAE"
                : matched.currency === "SAR"
                  ? "Saudi Arabia"
                  : matched.currency === "BHD"
                    ? "Bahrain"
                    : "Global",
            sizeMl: matched.sizesMl[0] ?? null,
            type: "verified-retailer",
            sourceUrl: f.officialUrl || null,
            verifiedAt: today,
          },
        ];
        enrichedPrices += 1;
      }

      if (
        Array.isArray(f.bottleSizesMl) &&
        f.bottleSizesMl.length === 0 &&
        matched.sizesMl.length > 0
      ) {
        f.bottleSizesMl = matched.sizesMl;
      }

      // Image fallback if missing
      const img = f.image as { localPath: string | null; sourceUrl: string | null };
      if (img && !img.localPath && !img.sourceUrl && matched.imageUrl) {
        img.sourceUrl = matched.imageUrl;
      }
    }

    // Format lowercase slug-like English names cleanly
    if (!/[\u0600-\u06FF]/.test(nameEn) && nameEn === nameEn.toLowerCase()) {
      nameEn = titleCase(nameEn);
    }
    f.nameEn = nameEn;

    // 3. Arabic name
    if (!f.nameAr || String(f.nameAr).trim() === "") {
      f.nameAr = toArabicName(nameEn) || nameEn;
      enrichedNameAr += 1;
    }

    // 4. Notes & Accords (Smell)
    const contextTexts = [
      nameEn,
      String(f.officialUrl || ""),
      matched?.title || "",
      matched?.description || "",
      ...(matched?.tags || []),
      matched?.productType || "",
    ];
    const extracted = extractNotesAndAccords(contextTexts.join(" \n "));

    const notes = f.notes as { top: string[]; middle: string[]; base: string[] };
    if (
      notes &&
      notes.top.length === 0 &&
      notes.middle.length === 0 &&
      notes.base.length === 0 &&
      (extracted.notes.top.length ||
        extracted.notes.middle.length ||
        extracted.notes.base.length)
    ) {
      f.notes = extracted.notes;
      enrichedNotes += 1;
    }

    if (
      Array.isArray(f.mainAccords) &&
      f.mainAccords.length === 0 &&
      extracted.accords.length > 0
    ) {
      f.mainAccords = extracted.accords;
      enrichedAccords += 1;
    }

    // 5. Gender (Sex)
    if (!f.gender || f.gender === "Unknown") {
      const g = extractGender(contextTexts);
      if (g) {
        f.gender = g;
        enrichedGender += 1;
      }
    }
  }

  await writeFile(
    "data/fragrances/fragrances.json",
    JSON.stringify(fragrances, null, 2),
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        totalFragrances: fragrances.length,
        cleanedPercentNames,
        enrichedNameAr,
        enrichedPrices,
        enrichedNotes,
        enrichedAccords,
        enrichedGender,
      },
      null,
      2,
    ),
  );
}

main();
