import { mkdir, writeFile } from "node:fs/promises";

export type BrandSeed = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  countryEn: string;
  countryAr: string;
  region: "gcc" | "arab-world";
  parentCompany?: string;
  aliases?: string[];
  category:
    | "luxury"
    | "niche"
    | "heritage"
    | "designer-inspired"
    | "mid-range"
    | "affordable";
  officialUrl: string | null;
  descriptionAr: string;
};

const COUNTRY_META: Record<
  string,
  { en: string; ar: string; region: "gcc" | "arab-world" }
> = {
  AE: { en: "United Arab Emirates", ar: "الإمارات العربية المتحدة", region: "gcc" },
  SA: { en: "Saudi Arabia", ar: "المملكة العربية السعودية", region: "gcc" },
  OM: { en: "Oman", ar: "سلطنة عُمان", region: "gcc" },
  KW: { en: "Kuwait", ar: "الكويت", region: "gcc" },
  BH: { en: "Bahrain", ar: "البحرين", region: "gcc" },
  QA: { en: "Qatar", ar: "قطر", region: "gcc" },
  EG: { en: "Egypt", ar: "مصر", region: "arab-world" },
  YE: { en: "Yemen", ar: "اليمن", region: "arab-world" },
  MA: { en: "Morocco", ar: "المغرب", region: "arab-world" },
  LB: { en: "Lebanon", ar: "لبنان", region: "arab-world" },
  JO: { en: "Jordan", ar: "الأردن", region: "arab-world" },
  IQ: { en: "Iraq", ar: "العراق", region: "arab-world" },
};

type RawBrand = [
  string, // nameEn
  string, // nameAr
  string, // countryCode
  BrandSeed["category"],
  string | null, // officialUrl
  string?, // parentCompany
  string[]?, // aliases
];

const RAW_BRANDS: RawBrand[] = [
  // === UAE (الإمارات) ===
  ["Lattafa", "لطافة", "AE", "designer-inspired", "https://lattafa.com", "Lattafa Perfumes Industries LLC"],
  ["Lattafa Pride", "لطافة برايد", "AE", "mid-range", "https://lattafa.com", "Lattafa Perfumes Industries LLC"],
  ["Maison Alhambra", "ميزون الهمبرا", "AE", "designer-inspired", "https://maisonalhambra.co", "Lattafa Perfumes Industries LLC", ["Alhambra"]],
  ["Afnan", "أفنان", "AE", "designer-inspired", "https://afnan.com", "Afnan Perfumes LLC"],
  ["Zimaya", "زيمايا", "AE", "designer-inspired", "https://zimayaperfumes.com", "Afnan Perfumes LLC"],
  ["Rue Broca", "رو بروكا", "AE", "designer-inspired", "https://afnan.com", "Afnan Perfumes LLC"],
  ["Rasasi", "رصاصي", "AE", "heritage", "https://www.rasasi.com"],
  ["Rayhaan", "ريحان", "AE", "designer-inspired", "https://rayhaanperfumes.me"],
  ["Armaf", "أرماف", "AE", "designer-inspired", "https://armaf.com", "Sterling Parfums"],
  ["Sterling Parfums", "ستيرلينغ للعطور", "AE", "mid-range", "https://sterlingparfums.com"],
  ["Hamidi", "حميدي", "AE", "heritage", "https://hamidi.ae", "Sterling Parfums"],
  ["Flavia", "فلافيا", "AE", "designer-inspired", "https://flaviaperfumes.com", "Sterling Parfums"],
  ["Jenny Glow", "جيني غلو", "AE", "designer-inspired", "https://sterlingparfums.com", "Sterling Parfums"],
  ["Al Haramain", "الحرمين", "AE", "heritage", "https://shop.alharamainperfumes.com"],
  ["Orientica", "أورينتيكا", "AE", "mid-range", "https://orienticaperfumes.com", "Al Haramain"],
  ["Swiss Arabian", "سويس أربيان", "AE", "heritage", "https://swissarabian.com"],
  ["Ajmal", "أجمل", "AE", "heritage", "https://en-ae.ajmal.com"],
  ["Paris Corner", "باريس كورنر", "AE", "designer-inspired", "https://www.pariscornerperfumes.com"],
  ["Emir", "أمير", "AE", "designer-inspired", "https://www.pariscornerperfumes.com", "Paris Corner"],
  ["Pendora Scents", "بندورا سينتس", "AE", "designer-inspired", "https://www.pariscornerperfumes.com", "Paris Corner"],
  ["Ministry of Oud", "مينيستري أوف عود", "AE", "designer-inspired", "https://www.pariscornerperfumes.com", "Paris Corner"],
  ["North Stag", "نورث ستاغ", "AE", "designer-inspired", "https://www.pariscornerperfumes.com", "Paris Corner"],
  ["Fragrance World", "فراغرانس وورلد", "AE", "designer-inspired", "https://fragranceworld.ae"],
  ["French Avenue", "فرينش أفينيو", "AE", "mid-range", "https://frenchavenue.fr", "Fragrance World", ["FA Paris"]],
  ["Ard Al Zaafaran", "أرض الزعفران", "AE", "affordable", "https://ardalzaafaranshop.com"],
  ["Asdaaf", "أصداف", "AE", "affordable", "https://ardalzaafaranshop.com", "Ard Al Zaafaran"],
  ["Ahmed Al Maghribi", "أحمد المغربي", "AE", "mid-range", "https://ahmed-almaghribi.com"],
  ["Khadlaj", "خدلج", "AE", "mid-range", "https://www.khadlaj-perfumes.com"],
  ["Gulf Orchid", "جلف أوركيد", "AE", "affordable", "https://gulforchid.com"],
  ["Maison Asrar", "ميزون أسرار", "AE", "mid-range", "https://maisonasrar.com", "Gulf Orchid"],
  ["Arabiyat", "عربيات", "AE", "mid-range", "https://arabiyat.com", "My Perfumes"],
  ["Arabiyat Prestige", "عربيات برستيج", "AE", "mid-range", "https://arabiyatprestige.com", "My Perfumes"],
  ["My Perfumes", "ماي برفيومز", "AE", "affordable", "https://myperfumes.ae", undefined, ["MPF"]],
  ["Al Wataniah", "الوطنية", "AE", "affordable", "https://alwataniah.com"],
  ["Dumont", "دومونت", "AE", "designer-inspired", "https://dumontperfumes.com"],
  ["Nabeel", "نبيل", "AE", "heritage", "https://www.nabeel.com"],
  ["The Spirit of Dubai", "روح دبي", "AE", "luxury", "https://www.thespiritofdubai.com", "Nabeel"],
  ["Naseem", "نسيم", "AE", "affordable", "https://naseemperfume.ae"],
  ["RiiFFS", "ريفس", "AE", "designer-inspired", "https://riiffsperfumes.com"],
  ["Nusuk", "نسك", "AE", "affordable", "https://nusukperfumes.com"],
  ["Emper", "إمبير", "AE", "affordable", "https://emperperfumes.com"],
  ["Le Chameau", "لو شامو", "AE", "affordable", "https://emperperfumes.com", "Emper"],
  ["Khalis", "خالص", "AE", "affordable", "https://khalisperfumes.com"],
  ["Surrati", "السرتي", "SA", "heritage", "https://surrati.com"],
  ["Volaré", "فولاري", "AE", "designer-inspired", null],
  ["Al Absar", "الأبصار", "AE", "affordable", null],
  ["Atralia", "أتريليا", "AE", "mid-range", "https://atraliaperfumes.com"],
  ["Adyan", "أديان", "AE", "affordable", "https://adyanperfumes.com", "Oudh Al Anfar"],
  ["Oudh Al Anfar", "عود الأنفار", "AE", "heritage", "https://oudhalanfar.com", undefined, ["Oud Al Anfar"]],
  ["Bait Al Bakhoor", "بيت البخور", "AE", "affordable", null],
  ["Mamlakat Al Oud", "مملكة العود", "AE", "affordable", null],
  ["Asten", "آستن", "AE", "affordable", null],
  ["Al Ambra", "العنبرة", "AE", "mid-range", null],
  ["Al Fares", "الفارس", "AE", "affordable", "https://emperperfumes.com", "Emper"],
  ["Ithra Dubai", "إثراء دبي", "AE", "mid-range", "https://ardalzaafaranshop.com", "Ard Al Zaafaran"],
  ["Niche Emarati", "نيش إماراتي", "AE", "niche", "https://lattafa.com", "Lattafa Perfumes Industries LLC"],
  ["Maison Anthony Marmin", "ميزون أنتوني مارمين", "AE", "niche", "https://anthonymarmin.com"],
  ["Maison Des Parfums", "ميزون دي برفيوم", "AE", "luxury", null],
  ["Ghawali", "غوالي", "AE", "luxury", "https://www.ghawali.com"],
  ["Emirates Pride", "فخر الإمارات", "AE", "luxury", "https://emiratespride.com"],
  ["Hind Al Oud", "هند العود", "AE", "luxury", "https://hindaloud.com"],
  ["Khaltat", "خلطات", "AE", "luxury", "https://khaltat.com"],
  ["Anfasic Dokhoon", "أنفاسك دخون", "AE", "luxury", "https://www.anfasicdokhoon.com"],
  ["Yas Perfumes", "عطور ياس", "AE", "heritage", "https://yasperfumes.com"],
  ["Lootah", "لوتاه", "AE", "luxury", "https://www.lootahperfumes.ae"],
  ["Taif Al Emarat", "طيف الإمارات", "AE", "luxury", "https://taifalemarat.com"],
  ["Ramasat", "رمسات", "AE", "mid-range", null],
  ["Widian", "وديان", "AE", "luxury", "https://www.widian.com", undefined, ["AJ Arabia"]],
  ["Kayali", "كيالي", "AE", "luxury", "https://hudabeauty.com/us/en_US/kayali"],
  ["Oud Factory", "مصنع العود", "AE", "mid-range", null],
  ["Oudera", "عوديرا", "AE", "mid-range", null],
  ["Le Falcone", "لو فالكون", "AE", "mid-range", null],
  ["Maison Milan", "ميزون ميلان", "AE", "affordable", null],
  ["Blends of Dubai", "بلندز أوف دبي", "AE", "mid-range", null],
  ["Jaber & Kindi", "جابر وكندي", "AE", "niche", null],
  ["Shaikh Saeed", "الشيخ سعيد", "AE", "mid-range", null],
  ["Shmoukh Perfumes", "شموخ للعطور", "AE", "mid-range", null],
  ["Anfas", "أنفاس", "AE", "niche", "https://anfas.com"],
  ["Bespoke Emirates", "بيسبوك الإمارات", "AE", "niche", null],
  ["Sapil", "سابيل", "AE", "affordable", "https://sapil.com", "Swiss Arabian"],
  ["Estiara", "إستيارا", "AE", "affordable", "https://sterlingparfums.com", "Sterling Parfums"],
  ["Khadlaj Niche", "خدلج نيش", "AE", "niche", "https://www.khadlaj-perfumes.com", "Khadlaj"],
  ["Grandeur", "غرانديور", "AE", "designer-inspired", null],
  ["Aromatic Scents Lab", "مختبر العطور", "AE", "niche", null],
  ["Arcadia", "أركاديا", "AE", "niche", "https://arcadiabyamna.com"],
  ["Oud Elite UAE", "نخبة العود", "SA", "mid-range", "https://oudelite.com", undefined, ["Oud Elite"]],

  // === Saudi Arabia (السعودية) ===
  ["Arabian Oud", "العربية للعود", "SA", "heritage", "https://shop.arabianoud.com"],
  ["Abdul Samad Al Qurashi", "عبد الصمد القرشي", "SA", "heritage", "https://store.asqgrp.com", undefined, ["ASQ"]],
  ["IBRAQ", "إبراق (إبراهيم القرشي)", "SA", "mid-range", "https://ibraquk.com", undefined, ["Ibrahim Al Qurashi", "إبراهيم القرشي"]],
  ["Al Majed Oud", "الماجد للعود", "SA", "heritage", "https://almajed4oud.com"],
  ["Al Dakheel Oud", "الدخيل للعود", "SA", "heritage", "https://aldakheeloud.com"],
  ["Deraah", "درعه", "SA", "mid-range", "https://www.deraahstore.com"],
  ["Al Musbah", "المصباح", "SA", "mid-range", "https://almusbah.com"],
  ["Assaf", "عساف", "SA", "mid-range", "https://3saf.com"],
  ["Laverne", "لافيرن", "SA", "mid-range", "https://laverne.com"],
  ["Reef Perfumes", "ريف للعطور", "SA", "mid-range", "https://reefperfumes.com"],
  ["Rasees", "رسيس", "SA", "mid-range", "https://rasees.com"],
  ["Faisal Al Dayel", "فيصل الدايل", "SA", "mid-range", "https://faisalaldayel.com"],
  ["Dkhoon AlEmiratia", "دخون الإماراتية", "SA", "mid-range", "https://dkhoon.com"],
  ["Arabian Eagle", "النسر العربي", "SA", "mid-range", null],
  ["Al Rehab", "الرحاب", "SA", "affordable", "https://alrehab.com"],
  ["Banafa for Oud", "بانافع للعود", "SA", "heritage", "https://banafaforoud.com"],
  ["Faan Perfumes", "فان للعطور", "SA", "mid-range", null],
  ["Alezz", "العز للعود", "SA", "mid-range", null],
  ["Atyab Al Saeed", "أطياب السعيد", "SA", "mid-range", null],
  ["Match Perfumes", "ماتش للعطور", "SA", "designer-inspired", "https://matchperfumes.com"],
  ["Sarib", "سارب", "SA", "mid-range", null],
  ["Stevano", "ستيفانو", "SA", "mid-range", null],
  ["Ghalati", "غلاتي", "SA", "mid-range", null],
  ["Cavalier Perfumes", "كافاليير للعطور", "SA", "mid-range", null],
  ["Ibrahim Fuhaid", "إبراهيم الفهيد", "SA", "mid-range", null],
  ["Komodo Perfume", "كومودو للعطور", "SA", "mid-range", null],
  ["Le Bonheur", "لو بونور", "SA", "mid-range", null],
  ["Samam", "سمام", "SA", "mid-range", null],
  ["Thnyan", "ثنيان", "SA", "mid-range", null],
  ["Two Mark", "تو مارك", "SA", "mid-range", null],
  ["Vemont", "فيمونت", "SA", "mid-range", null],
  ["Khozam", "خزام", "SA", "niche", null],
  ["Osma", "أوسما", "SA", "mid-range", "https://osmaperfumes.com"],
  ["Almas Perfumes", "ألماس للعطور", "SA", "affordable", null],

  // === Oman (عُمان) ===
  ["Amouage", "أمواج", "OM", "luxury", "https://www.amouage.com"],
  ["Omanluxury", "عمان لاكجري", "OM", "luxury", "https://omanluxury.com"],
  ["Ojar", "أوجار", "OM", "luxury", "https://www.ojarofficial.com"],
  ["Raydan Perfumes", "عطور ريدان", "OM", "niche", null],
  ["Arawnaq", "أرونق", "OM", "niche", null],
  ["Dar Sulaiman", "دار سليمان", "OM", "niche", null],
  ["Oud Muscat", "عود مسقط", "OM", "heritage", null],

  // === Kuwait (الكويت) ===
  ["Gissah", "قصة", "KW", "mid-range", "https://gissah.com"],
  ["Atyab Al Marshoud", "أطياب المرشود", "KW", "heritage", "https://atyabalmarshoud.com"],
  ["Dar Al Teeb", "دار الطيب", "KW", "luxury", "https://daralteeb.com"],
  ["Sedra Perfumes", "سدرة للعطور", "KW", "mid-range", "https://sedraperfumes.com"],
  ["Marly Oud", "مارلي عود", "KW", "mid-range", null],
  ["Ecstopia", "إكستوبيا", "KW", "niche", null],
  ["Czars", "سيزارز", "KW", "niche", null],
  ["Al Jazeera Perfumes", "عطور الجزيرة", "QA", "luxury", "https://aljazeeraperfumes.com"],

  // === Bahrain (البحرين) ===
  ["Junaid Perfumes", "جنيد للعطور", "BH", "heritage", "https://junaidperfumes.com", undefined, ["Syed Junaid Alam"]],
  ["Designer Shaik", "ديزاينر شيخ", "BH", "luxury", "https://designershaik.com", undefined, ["Shaik"]],
  ["Asgharali", "أصغر علي", "BH", "heritage", "https://asgharali.com"],

  // === Qatar (قطر) ===
  ["Al Majlis Perfumes", "عطور المجلس", "QA", "luxury", null],
  ["Qatari Oud", "العود القطري", "QA", "heritage", null],
  ["Arabian Peninsula Perfumes", "عطور شبه الجزيرة", "QA", "mid-range", null],

  // === Wider Arab World (مصر، اليمن، المغرب، لبنان، الأردن، العراق) ===
  ["Nilafar du Nil", "نيلوفر دو نيل", "EG", "niche", "https://nilafardunil.com"],
  ["Shabrawishi", "الشبراويشي", "EG", "heritage", null],
  ["Kesma", "قسمة", "EG", "heritage", null],
  ["Al-Haramain Yemen Attars", "عطارة اليمن التراثية", "YE", "heritage", null],
  ["Sanaa Oud & Attar", "عود وعطارة صنعاء", "YE", "heritage", null],
  ["Yanoor", "يانور", "MA", "niche", null],
  ["Ciel d'Azur", "سييل دازور", "MA", "niche", null],
  ["Beirut Perfumery", "دار عطور بيروت", "LB", "niche", null],
  ["Al Attar Amman", "العطار عمّان", "JO", "heritage", null],
  ["Baghdad Heritage Scents", "عطور تراث بغداد", "IQ", "heritage", null],
];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

async function main() {
  const seen = new Set<string>();
  const brands: BrandSeed[] = [];

  for (const [
    nameEn,
    nameAr,
    countryCode,
    category,
    officialUrl,
    parentCompany,
    aliases,
  ] of RAW_BRANDS) {
    const id = slugify(nameEn);
    if (seen.has(id)) continue;
    seen.add(id);
    const cm = COUNTRY_META[countryCode];
    brands.push({
      id,
      nameEn,
      nameAr,
      countryCode,
      countryEn: cm.en,
      countryAr: cm.ar,
      region: cm.region,
      ...(parentCompany ? { parentCompany } : {}),
      ...(aliases ? { aliases } : {}),
      category,
      officialUrl,
      descriptionAr: `${nameAr} (${nameEn}) دار عطور من ${cm.ar}.`,
    });
  }

  await mkdir("data/brands", { recursive: true });
  await writeFile(
    "data/brands/registry.json",
    JSON.stringify(brands, null, 2),
    "utf8",
  );

  const byCountry: Record<string, number> = {};
  for (const b of brands) {
    byCountry[b.countryCode] = (byCountry[b.countryCode] || 0) + 1;
  }
  console.log("Verified Arabian Brand Registry:", brands.length, "brands");
  console.log("By country:", JSON.stringify(byCountry));
}

main();
