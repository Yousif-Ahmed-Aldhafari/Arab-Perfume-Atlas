export type Gender = "Men" | "Women" | "Unisex" | "Unknown";
export type Price = {
  amount: number | null;
  min: number;
  max: number;
  currency: "USD" | "SAR" | "AED" | "YER" | "EUR" | "GBP" | "BHD" | "KWD" | "OMR" | "QAR" | string;
  region: string;
  sizeMl: number | null;
  type: "verified-retailer" | "estimated" | "converted";
  sourceUrl: string | null;
  verifiedAt: string | null;
};
export type Similar = {
  name: string;
  priceLabel: string | null;
  relationship:
    "official-inspiration" | "commonly-reported" | "similar-profile";
  status: "verified" | "unverified";
  sources: string[];
};
export type AtlasBrand = {
  id: string;
  nameEn: string;
  nameAr: string;
  countryCode: string;
  countryEn: string;
  countryAr: string;
  region: "gcc" | "arab-world";
  parentCompany: string | null;
  category: string;
  officialUrl: string | null;
  totalFragrances: number;
  coverageStatus: string;
};

export type RatingSourceItem = {
  p: string;
  u: string;
  o: number | null;
  m: number;
};

export type RatingIntel = {
  r: number | null;
  wr: number | null;
  v: number | null;
  rev: number | null;
  sc: number | null;
  lg: number | null;
  sg: number | null;
  bt: number | null;
  fs: number | null;
  fa: string;
  fe: string;
  ca: string;
  ce: string;
  dt: string;
  src: RatingSourceItem[];
};

export type Fragrance = {
  id: string;
  brand: string;
  brandId?: string;
  countryCode?: string;
  nameEn: string;
  nameAr: string | null;
  officialNameEn?: string | null;
  officialNameAr?: string | null;
  nameAliases?: string[];
  originalRetailerTitle?: string | null;
  nameVerification?: {
    status: string;
    sourceUrl: string;
    verifiedAt: string;
  } | null;
  gender: Gender;
  releaseYear: number | null;
  concentration: string | null;
  bottleSizesMl: number[];
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  mainAccords: string[];
  family: string | null;
  seasons: string[];
  occasions: string[];
  prices: Price[];
  image: {
    localPath: string | null;
    sourceUrl: string | null;
    licenseStatus: string;
    verified: boolean;
  };
  officialUrl: string | null;
  sources: string[];
  similar: Similar[];
  alternatives: Similar[];
  verificationStatus: string;
};
