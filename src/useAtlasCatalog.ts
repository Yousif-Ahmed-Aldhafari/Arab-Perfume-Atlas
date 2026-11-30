import { useEffect, useState } from "react";
import { brands as coreBrands, fragrances as coreFragrances } from "./data/catalog";
import type { AtlasBrand, Fragrance, RatingIntel } from "./types";

const CORE_BRANDS: AtlasBrand[] = coreBrands.map((b) => ({
  id: b.toLowerCase().replace(/\s+/g, "-"),
  nameEn: b,
  nameAr: b,
  countryCode: b === "IBRAQ" ? "SA" : "AE",
  countryEn: b === "IBRAQ" ? "Saudi Arabia" : "United Arab Emirates",
  countryAr: b === "IBRAQ" ? "السعودية" : "الإمارات",
  region: "gcc",
  parentCompany: null,
  category: "mid-range",
  officialUrl: null,
  totalFragrances: coreFragrances.filter((f) => f.brand === b).length,
  coverageStatus: "verified-catalog",
}));

export function useAtlasCatalog() {
  const [fragrances, setFragrances] = useState<Fragrance[]>(coreFragrances);
  const [brands, setBrands] = useState<AtlasBrand[]>(CORE_BRANDS);
  const [ratings, setRatings] = useState<Record<string, RatingIntel>>({});
  const [redirects, setRedirects] = useState<Record<string, string>>({});
  const [expandedLoaded, setExpandedLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL;
    Promise.all([
      fetch(`${base}data/atlas-catalog.json`).then((r) =>
        r.ok ? (r.json() as Promise<Fragrance[]>) : [],
      ),
      fetch(`${base}data/atlas-brands.json`).then((r) =>
        r.ok ? (r.json() as Promise<AtlasBrand[]>) : [],
      ),
      fetch(`${base}data/atlas-ratings.json`).then((r) =>
        r.ok ? (r.json() as Promise<Record<string, RatingIntel>>) : {},
      ),
      fetch(`${base}data/atlas-redirects.json`).then((r) =>
        r.ok ? (r.json() as Promise<Record<string, string>>) : {},
      ),
    ])
      .then(([extraFragrances, fullBrands, ratingMap, redirectMap]) => {
        if (cancelled) return;
        if (Array.isArray(extraFragrances) && extraFragrances.length > 0) {
          const coreIds = new Set(coreFragrances.map((f) => f.id));
          const merged = [
            ...coreFragrances,
            ...extraFragrances.filter((f) => !coreIds.has(f.id)),
          ];
          setFragrances(merged);
        }
        if (Array.isArray(fullBrands) && fullBrands.length > 0) {
          setBrands(fullBrands);
        }
        if (ratingMap && typeof ratingMap === "object" && !Array.isArray(ratingMap)) {
          setRatings(ratingMap as Record<string, RatingIntel>);
        }
        if (redirectMap && typeof redirectMap === "object" && !Array.isArray(redirectMap)) {
          setRedirects(redirectMap as Record<string, string>);
        }
        setExpandedLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setExpandedLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { fragrances, brands, ratings, redirects, expandedLoaded };
}
