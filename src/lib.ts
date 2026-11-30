import type { Fragrance, Price } from "./types";

const perfumeImages = import.meta.glob(
  "./assets/perfumes/**/*.{jpg,jpeg,png,webp,avif}",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
const brandLogos = import.meta.glob(
  "./assets/brands/*.{png,jpg,jpeg,webp,svg}",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
const alternativeImages = import.meta.glob(
  "./assets/alternatives/*.{png,jpg,jpeg,webp,avif}",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
export const alternativeImage = (name: string): string => {
  const slug = name
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const entry = Object.entries(alternativeImages).find(([k]) =>
    k.includes(`/${slug}.`),
  );
  return entry
    ? entry[1]
    : `${import.meta.env.BASE_URL}images/image-unavailable.svg`;
};
export const brandLogo = (brand: string): string | null => {
  const slug = brand.toLowerCase().replace(/\s+/g, "-");
  const entry = Object.entries(brandLogos).find(([k]) =>
    k.includes(`/${slug}.`),
  );
  return entry ? entry[1] : null;
};
export const genderAr = {
  Men: "رجالي",
  Women: "نسائي",
  Unisex: "للجنسين",
  Unknown: "غير معروف",
} as const;
export const priceLabel = (p?: Price, locale: "ar" | "en" = "ar") => {
  if (!p) return locale === "ar" ? "السعر غير موثق" : "Price undocumented";
  return p.amount !== null
    ? `${p.amount} ${p.currency}`
    : `${p.min}–${p.max} ${p.currency}`;
};
export const imagePath = (f: Fragrance) => {
  if (f.image.localPath) {
    return (
      perfumeImages[`./${f.image.localPath.replace(/^\//, "")}`] ||
      f.image.sourceUrl ||
      `${import.meta.env.BASE_URL}images/image-unavailable.svg`
    );
  }
  return (
    f.image.sourceUrl ||
    `${import.meta.env.BASE_URL}images/image-unavailable.svg`
  );
};
export const splitAccords = (accords: string[]): string[] => {
  const out: string[] = [];
  for (const item of accords) {
    for (const part of item.split(/\s+و(?!(?:ردي|وسط)(?=\s|$))(?=[\u0621-\u064A])|[,،]/)) {
      const clean = part.trim();
      if (clean && !out.includes(clean)) out.push(clean);
    }
  }
  return out;
};

export const searchText = (f: Fragrance) =>
  [
    f.brand,
    f.nameEn,
    f.nameAr,
    ...(f.nameAliases ?? []),
    f.originalRetailerTitle,
    ...f.mainAccords,
    f.family,
    ...f.notes.top,
    ...f.notes.middle,
    ...f.notes.base,
    ...f.similar.map((x) => x.name),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("ar");
