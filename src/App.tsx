import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Flame,
  Gauge,
  Heart,
  Info,
  Languages,
  Layers3,
  Menu,
  Moon,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  TrendingUp,
  Trophy,
  WalletCards,
  Upload,
  X,
} from "lucide-react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { copy, genderLabel, type Locale } from "./i18n";
import { alternativeImage, brandLogo, imagePath, priceLabel, searchText, splitAccords } from "./lib";
import type { AtlasBrand, Fragrance, RatingIntel } from "./types";
import { useAtlasCatalog } from "./useAtlasCatalog";
import { useStoredList } from "./useStoredList";

type Theme = "light" | "dark";

type Ctx = {
  locale: Locale;
  toggleLocale: () => void;
  theme: Theme;
  toggleTheme: () => void;
  fragrances: Fragrance[];
  brands: AtlasBrand[];
  ratings: Record<string, RatingIntel>;
  redirects: Record<string, string>;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  compare: string[];
  toggleCompare: (id: string) => void;
  setFavorites: (v: string[]) => void;
  notify: (msg: string) => void;
};

const FALLBACK_IMG = `${import.meta.env.BASE_URL}images/image-unavailable.svg`;
const onImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
  if (!e.currentTarget.src.endsWith("image-unavailable.svg")) {
    e.currentTarget.src = FALLBACK_IMG;
  }
};

const COUNTRY_NAMES: Record<string, { ar: string; en: string }> = {
  AE: { ar: "الإمارات", en: "UAE" },
  SA: { ar: "السعودية", en: "Saudi Arabia" },
  OM: { ar: "عُمان", en: "Oman" },
  KW: { ar: "الكويت", en: "Kuwait" },
  BH: { ar: "البحرين", en: "Bahrain" },
  QA: { ar: "قطر", en: "Qatar" },
  EG: { ar: "مصر", en: "Egypt" },
  YE: { ar: "اليمن", en: "Yemen" },
  MA: { ar: "المغرب", en: "Morocco" },
  LB: { ar: "لبنان", en: "Lebanon" },
  JO: { ar: "الأردن", en: "Jordan" },
  IQ: { ar: "العراق", en: "Iraq" },
};

const PAGE_SIZE = 24;

function getInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem("apa-locale-v1");
    return saved === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem("apa-theme-v1");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage errors
  }
  return "light";
}

function hostLabel(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const seg = u.pathname.split("/").filter(Boolean).pop();
    return seg ? `${host} / ${seg.slice(0, 22)}` : host;
  } catch {
    return url;
  }
}

export default function App() {
  const [menu, setMenu] = useState(false);
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const { fragrances, brands, ratings, redirects } = useAtlasCatalog();
  const [favorites, setFavorites, toggleFavorite] =
    useStoredList("apa-favorites-v1");
  const [compare, setCompare, toggleCompareRaw] = useStoredList("apa-compare-v1");

  const t = copy[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("apa-locale-v1", locale);
    } catch {
      // ignore
    }
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("apa-theme-v1", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const canonicalize = (ids: string[]) => [
      ...new Set(ids.map((id) => redirects[id] ?? id)),
    ];
    setFavorites((current) => canonicalize(current));
    setCompare((current) => canonicalize(current));
  }, [redirects, setCompare, setFavorites]);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  };

  const ctx: Ctx = {
    locale,
    toggleLocale: () => setLocale((l) => (l === "ar" ? "en" : "ar")),
    theme,
    toggleTheme: () => setTheme((th) => (th === "light" ? "dark" : "light")),
    fragrances,
    brands,
    ratings,
    redirects,
    favorites,
    toggleFavorite,
    compare,
    toggleCompare: (id) => {
      if (!compare.includes(id) && compare.length >= 4) {
        notify(t.compare.limitReached);
        return;
      }
      toggleCompareRaw(id);
    },
    setFavorites,
    notify,
  };

  return (
    <div className="app">
      <a className="skip" href="#content">
        {t.skip}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" onClick={() => setMenu(false)}>
            <span className="mark" aria-hidden="true">
              أ
            </span>
            <span className="brand-text">
              <strong>{t.brandTitle}</strong>
              <small>{t.brandSub}</small>
            </span>
          </Link>

          <nav
            id="primary-nav"
            className={`site-nav ${menu ? "open" : ""}`}
            onClick={() => setMenu(false)}
          >
            <NavLink to="/catalog">{t.nav.catalog}</NavLink>
            <NavLink to="/brands">{t.nav.brands}</NavLink>
            <NavLink to="/alternatives">{t.nav.alternatives}</NavLink>
            <NavLink to="/rankings">{t.nav.rankings}</NavLink>
            <NavLink to="/compare">
              {t.nav.compare}{" "}
              {compare.length > 0 && (
                <b className="nav-badge">{compare.length}</b>
              )}
            </NavLink>
            <NavLink to="/favorites">
              {t.nav.favorites}{" "}
              {favorites.length > 0 && (
                <b className="nav-badge">{favorites.length}</b>
              )}
            </NavLink>
          </nav>

          <div className="header-controls">
            <button
              type="button"
              className="icon-btn"
              onClick={ctx.toggleLocale}
              aria-label={t.langToggle}
              title={t.langToggle}
            >
              <Languages size={17} aria-hidden="true" />
              <span>{locale === "ar" ? "EN" : "AR"}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={ctx.toggleTheme}
              aria-label={theme === "light" ? t.themeDark : t.themeLight}
              title={theme === "light" ? t.themeDark : t.themeLight}
            >
              {theme === "light" ? (
                <Moon size={17} aria-hidden="true" />
              ) : (
                <Sun size={17} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-controls="primary-nav"
              aria-label={menu ? t.menuClose : t.menuOpen}
            >
              {menu ? (
                <X size={19} aria-hidden="true" />
              ) : (
                <Menu size={19} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="content">
        <Routes>
          <Route path="/" element={<Home {...ctx} />} />
          <Route path="/catalog" element={<Catalog {...ctx} />} />
          <Route path="/brands" element={<Brands {...ctx} />} />
          <Route path="/brand/:brand" element={<Catalog {...ctx} />} />
          <Route path="/fragrance/:id" element={<Detail {...ctx} />} />
          <Route path="/alternatives" element={<Alternatives {...ctx} />} />
          <Route path="/rankings" element={<Rankings {...ctx} />} />
          <Route path="/compare" element={<Compare {...ctx} />} />
          <Route path="/favorites" element={<Favorites {...ctx} />} />
          <Route path="*" element={<NotFound {...ctx} />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <strong>{t.footer.title}</strong>
            <p>{t.footer.desc}</p>
          </div>
          <div className="footer-links">
            <Link to="/catalog">{t.nav.catalog}</Link>
            <Link to="/brands">{t.nav.brands}</Link>
            <Link to="/alternatives">{t.nav.alternatives}</Link>
            <Link to="/compare">{t.nav.compare}</Link>
          </div>
          <small>{t.footer.disclaimer}</small>
        </div>
      </footer>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

function Home(ctx: Ctx) {
  const t = copy[ctx.locale];
  const isRtl = ctx.locale === "ar";
  const heroPool = useMemo(() => {
    const picks = [
      "lattafa-khamrah",
      "afnan-supremacy-in-oud",
      "rasasi-hawas-for-him",
    ]
      .map((id) => ctx.fragrances.find((f) => f.id === id))
      .filter(Boolean) as Fragrance[];
    return picks.length === 3 ? picks : ctx.fragrances.slice(0, 3);
  }, [ctx.fragrances]);

  const featured = useMemo(() => ctx.fragrances.slice(0, 4), [ctx.fragrances]);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">{t.hero.eyebrow}</span>
          <h1>
            {t.hero.titleLine1}
            <span>{t.hero.titleLine2}</span>
          </h1>
          <p className="hero-subtitle">{t.hero.subtitle}</p>
          <div className="actions">
            <Link className="primary" to="/catalog">
              {t.hero.ctaPrimary}
              {isRtl ? (
                <ChevronLeft size={18} aria-hidden="true" />
              ) : (
                <ChevronRight size={18} aria-hidden="true" />
              )}
            </Link>
            <Link className="secondary" to="/alternatives">
              {t.hero.ctaSecondary}
            </Link>
          </div>
          <div className="stats">
            <div className="stat-item">
              <b>{ctx.fragrances.length}</b>
              <span>{t.hero.statFragrances}</span>
            </div>
            <div className="stat-item">
              <b>{ctx.brands.length}</b>
              <span>{t.hero.statBrands}</span>
            </div>
            <div className="stat-item">
              <b>{ctx.fragrances.filter((x) => x.similar.length).length}</b>
              <span>{t.hero.statSimilar}</span>
            </div>
          </div>
        </div>

        <div className="hero-showcase" aria-label={t.hero.featuredTitle}>
          <Link
            className="showcase-feature"
            to={`/fragrance/${heroPool[0].id}`}
          >
            <div className="showcase-media">
              <img
                src={imagePath(heroPool[0])}
                alt={heroPool[0].nameEn}
                width={260}
                height={260}
              />
            </div>
            <div className="showcase-meta">
              <small>{heroPool[0].brand}</small>
              {heroPool[0].nameAr && (
                <strong className="showcase-name-ar">{heroPool[0].nameAr}</strong>
              )}
              <span className="showcase-name-en" dir="ltr">
                {heroPool[0].nameEn}
              </span>
            </div>
          </Link>
          <div className="showcase-stack">
            {heroPool.slice(1, 3).map((item) => (
              <Link
                key={item.id}
                className="showcase-tile"
                to={`/fragrance/${item.id}`}
              >
                <div className="showcase-media">
                  <img
                    src={imagePath(item)}
                    alt={item.nameEn}
                    width={140}
                    height={140}
                  />
                </div>
                <div className="showcase-meta">
                  <small>{item.brand}</small>
                  {item.nameAr && (
                    <strong className="showcase-name-ar">{item.nameAr}</strong>
                  )}
                  <span className="showcase-name-en" dir="ltr">
                    {item.nameEn}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="section-inner">
          <header className="section-title">
            <div>
              <span className="eyebrow">{t.hero.featuredEyebrow}</span>
              <h2>{t.hero.featuredTitle}</h2>
            </div>
            <Link className="section-link" to="/catalog">
              {t.hero.viewAll}
              {isRtl ? (
                <ChevronLeft size={18} aria-hidden="true" />
              ) : (
                <ChevronRight size={18} aria-hidden="true" />
              )}
            </Link>
          </header>
          <div className="cards">
            {featured.map((f) => (
              <Card key={f.id} fragrance={f} {...ctx} />
            ))}
          </div>
        </div>
      </section>

      <section className="trust">
        <div className="trust-item">
          <Check size={18} aria-hidden="true" />
          <span>{t.hero.trust1}</span>
        </div>
        <div className="trust-item">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>{t.hero.trust2}</span>
        </div>
        <div className="trust-item">
          <Share2 size={18} aria-hidden="true" />
          <span>{t.hero.trust3}</span>
        </div>
      </section>
    </>
  );
}

function getPageItems(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) items.push("ellipsis");
  for (let p = left; p <= right; p += 1) items.push(p);
  if (right < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
}

function Catalog(ctx: Ctx) {
  const { brand } = useParams();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const gender = params.get("gender") || "";
  const accord = params.get("accord") || "";
  const country = params.get("country") || "";
  const sort = params.get("sort") || "name";
  const t = copy[ctx.locale];
  const gLabel = genderLabel[ctx.locale];

  const list = useMemo(
    () =>
      ctx.fragrances
        .filter(
          (f) =>
            (!brand || f.brand === brand) &&
            (!q || searchText(f).includes(q.toLocaleLowerCase("ar"))) &&
            (!gender || f.gender === gender) &&
            (!country || f.countryCode === country) &&
            (!accord || f.mainAccords.some((x) => x.includes(accord))),
        )
        .sort((a, b) => {
          const ra = ctx.ratings[a.id];
          const rb = ctx.ratings[b.id];
          if (sort === "price")
            return (a.prices[0]?.min ?? 999999) - (b.prices[0]?.min ?? 999999);
          if (sort === "brand") return a.brand.localeCompare(b.brand);
          if (sort === "rating") return (rb?.wr ?? rb?.r ?? -1) - (ra?.wr ?? ra?.r ?? -1);
          if (sort === "rating-asc") return (ra?.r ?? 99) - (rb?.r ?? 99);
          if (sort === "fame") return (rb?.fs ?? -1) - (ra?.fs ?? -1);
          if (sort === "votes") return (rb?.v ?? -1) - (ra?.v ?? -1);
          if (sort === "reviews") return (rb?.rev ?? -1) - (ra?.rev ?? -1);
          if (sort === "longevity") return (rb?.lg ?? -1) - (ra?.lg ?? -1);
          if (sort === "sillage") return (rb?.sg ?? -1) - (ra?.sg ?? -1);
          return a.nameEn.localeCompare(b.nameEn);
        }),
    [ctx.fragrances, ctx.ratings, brand, q, gender, country, accord, sort],
  );

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    n.delete("page");
    setParams(n);
  };

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const rawPage = Number.parseInt(params.get("page") || "1", 10);
  const page = Number.isFinite(rawPage)
    ? Math.min(Math.max(1, rawPage), totalPages)
    : 1;
  const start = (page - 1) * PAGE_SIZE;

  const goToPage = (nextPage: number) => {
    const clamped = Math.min(Math.max(1, nextPage), totalPages);
    const n = new URLSearchParams(params);
    if (clamped <= 1) n.delete("page");
    else n.set("page", String(clamped));
    setParams(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasFilters = Boolean(q || gender || accord || country || sort !== "name");
  const visible = list.slice(start, start + PAGE_SIZE);

  return (
    <section className="page">
      <PageHead
        eyebrow={brand ? t.catalog.eyebrowBrand : t.catalog.eyebrowAll}
        title={brand || t.catalog.titleAll}
        text={`${list.length} ${t.catalog.countSuffix}`}
      />
      <div className="toolbar">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => set("q", e.target.value)}
            placeholder={t.catalog.searchPlaceholder}
            aria-label={t.catalog.searchPlaceholder}
          />
          {q && (
            <button
              type="button"
              className="search-clear"
              onClick={() => set("q", "")}
              aria-label={t.viewer.close}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </label>
        <FilterSelect
          label={t.detail.classification}
          value={gender}
          onChange={(v) => set("gender", v)}
          options={[
            { value: "", label: t.catalog.allGenders },
            { value: "Men", label: gLabel.Men },
            { value: "Women", label: gLabel.Women },
            { value: "Unisex", label: gLabel.Unisex },
          ]}
        />
        <FilterSelect
          label={t.detail.mainAccords}
          value={accord}
          onChange={(v) => set("accord", v)}
          options={[
            { value: "", label: t.catalog.allAccords },
            ...[
              "عود",
              "فانيليا",
              "عنبر",
              "جلد",
              "بخور",
              "مسك",
              "ورد",
              "حمضيات",
              "قهوة",
              "قرفة",
            ].map((x) => ({ value: x, label: x })),
          ]}
        />
        <FilterSelect
          label={t.catalog.countryLabel}
          value={country}
          onChange={(v) => set("country", v)}
          options={[
            { value: "", label: t.catalog.allCountries },
            ...Object.entries(COUNTRY_NAMES).map(([code, names]) => ({
              value: code,
              label: ctx.locale === "ar" ? names.ar : names.en,
            })),
          ]}
        />
        <FilterSelect
          label={t.catalog.sortLabel}
          value={sort}
          onChange={(v) => set("sort", v)}
          options={[
            { value: "name", label: t.catalog.sortName },
            { value: "rating", label: t.catalog.sortRating },
            { value: "fame", label: t.catalog.sortFame },
            { value: "votes", label: t.catalog.sortVotes },
            { value: "reviews", label: t.catalog.sortReviews },
            { value: "longevity", label: t.catalog.sortLongevity },
            { value: "sillage", label: t.catalog.sortSillage },
            { value: "price", label: t.catalog.sortPrice },
            { value: "brand", label: t.catalog.sortBrand },
          ]}
        />
        {hasFilters && (
          <button
            type="button"
            className="secondary"
            onClick={() => setParams(new URLSearchParams())}
          >
            {t.catalog.clearFilters}
          </button>
        )}
      </div>

      {list.length > 0 && (
        <div className="catalog-status">
          <span>
            {t.catalog.showingRange(start + 1, start + visible.length, list.length)}
          </span>
          {totalPages > 1 && (
            <span>{t.catalog.pageOf(page, totalPages)}</span>
          )}
        </div>
      )}

      {list.length ? (
        <>
          <div className="cards">
            {visible.map((f) => (
              <Card
                key={f.id}
                fragrance={f}
                {...ctx}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <nav
              className="pagination"
              aria-label={t.catalog.paginationLabel}
            >
              <button
                type="button"
                className="secondary pagination-nav"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
              >
                {ctx.locale === "ar" ? (
                  <ChevronRight size={16} aria-hidden="true" />
                ) : (
                  <ChevronLeft size={16} aria-hidden="true" />
                )}
                <span>{t.catalog.prevPage}</span>
              </button>

              <div className="pagination-pages">
                {getPageItems(page, totalPages).map((item, idx) =>
                  item === "ellipsis" ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="pagination-ellipsis"
                      aria-hidden="true"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      className={
                        item === page
                          ? "primary pagination-page"
                          : "secondary pagination-page"
                      }
                      aria-current={item === page ? "page" : undefined}
                      onClick={() => goToPage(item)}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>

              <button
                type="button"
                className="secondary pagination-nav"
                disabled={page >= totalPages}
                onClick={() => goToPage(page + 1)}
              >
                <span>{t.catalog.nextPage}</span>
                {ctx.locale === "ar" ? (
                  <ChevronLeft size={16} aria-hidden="true" />
                ) : (
                  <ChevronRight size={16} aria-hidden="true" />
                )}
              </button>
            </nav>
          )}
        </>
      ) : (
        <Empty text={t.catalog.empty} locale={ctx.locale} />
      )}
    </section>
  );
}

function StarRating({
  rating,
  votes,
  size = 14,
  locale = "ar",
  showLabel = false,
}: {
  rating: number | null;
  votes: number | null;
  size?: number;
  locale?: Locale;
  showLabel?: boolean;
}) {
  const value = rating ?? 0;
  const count = votes ?? 0;
  const filledCount = Math.round(value);
  const aria =
    locale === "ar"
      ? `التقييم ${value.toFixed(1)} من 5، عدد التقييمات ${count.toLocaleString("en-US")}`
      : `Rated ${value.toFixed(1)} out of 5, ${count.toLocaleString("en-US")} ratings`;

  return (
    <span className="star-rating" aria-label={aria}>
      <span className="star-icons" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={size}
            className={n <= filledCount ? "star-filled" : "star-empty"}
            fill={n <= filledCount ? "currentColor" : "none"}
          />
        ))}
      </span>
      {rating !== null && (
        <strong className="star-score">{rating.toFixed(2)}</strong>
      )}
      <small className="star-count">
        ({count.toLocaleString("en-US")}
        {showLabel ? (locale === "ar" ? " تقييم" : " ratings") : ""})
      </small>
    </span>
  );
}

function PopularityBadge({
  intel,
  locale = "ar",
}: {
  intel?: RatingIntel;
  locale?: Locale;
}) {
  const hasFame = Boolean(intel && intel.fs !== null);
  const label = hasFame
    ? locale === "ar"
      ? intel!.fa
      : intel!.fe
    : locale === "ar"
      ? "غير مصنف بعد"
      : "Unranked";
  const isHigh = hasFame && (intel!.fs ?? 0) >= 60;

  return (
    <span
      className={`fame-pill ${!hasFame ? "unranked" : isHigh ? "high" : ""}`}
      title={
        hasFame
          ? `${locale === "ar" ? "مؤشر الشهرة" : "Fame score"}: ${intel!.fs}/100`
          : undefined
      }
    >
      {isHigh ? (
        <Flame size={13} aria-hidden="true" />
      ) : (
        <TrendingUp size={13} aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}

function Card({
  fragrance: f,
  ...ctx
}: Ctx & { fragrance: Fragrance }) {
  const navigate = useNavigate();
  const p = f.prices[0];
  const r = ctx.ratings[f.id];
  const t = copy[ctx.locale];
  const gLabel = genderLabel[ctx.locale];
  const isFav = ctx.favorites.includes(f.id);
  const isCompare = ctx.compare.includes(f.id);
  const hasImage = Boolean(f.image.localPath || f.image.sourceUrl);

  return (
    <article
      className="card"
      onClick={() => navigate(`/fragrance/${f.id}`)}
    >
      <div className="photo">
        <Link
          to={`/fragrance/${f.id}`}
          onClick={(e) => e.stopPropagation()}
        >
          <img
            loading="lazy"
            width={320}
            height={340}
            src={imagePath(f)}
            onError={onImgError}
            alt={hasImage ? f.nameEn : `${t.card.unavailable}: ${f.nameEn}`}
          />
        </Link>
        <button
          type="button"
          className={`heart ${isFav ? "on" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            ctx.toggleFavorite(f.id);
          }}
          aria-label={isFav ? t.card.favRemove : t.card.favAdd}
          aria-pressed={isFav}
        >
          <Heart
            size={18}
            fill={isFav ? "currentColor" : "none"}
            aria-hidden="true"
          />
        </button>
        {!hasImage && <span className="unavailable">{t.card.unavailable}</span>}
      </div>
      <div className="card-body">
        <Link
          to={`/brand/${encodeURIComponent(f.brand)}`}
          className="overline"
          onClick={(e) => e.stopPropagation()}
        >
          {f.brand}
        </Link>
        <Link
          className="card-name"
          to={`/fragrance/${f.id}`}
          onClick={(e) => e.stopPropagation()}
        >
          {f.nameAr && <span className="name-ar">{f.nameAr}</span>}
          <span className="name-en" dir="ltr">
            {f.nameEn}
          </span>
        </Link>
        <small className="card-sub">
          {gLabel[f.gender]}
          {f.concentration ? ` · ${f.concentration}` : ""}
        </small>
        <div className="chips">
          {splitAccords(f.mainAccords)
            .slice(0, 4)
            .map((x) => (
              <span key={x}>{x}</span>
            ))}
        </div>
        <div className="card-rating-row">
          <StarRating
            rating={r?.r ?? null}
            votes={r?.v ?? null}
            locale={ctx.locale}
          />
          <PopularityBadge intel={r} locale={ctx.locale} />
        </div>
        <div className="price-row">
          <strong>{priceLabel(p, ctx.locale)}</strong>
          <button
            type="button"
            className={`compare-toggle ${isCompare ? "selected" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              ctx.toggleCompare(f.id);
            }}
            aria-pressed={isCompare}
          >
            <ArrowLeftRight size={15} aria-hidden="true" />
            <span>{isCompare ? t.card.compareAdded : t.card.compareAdd}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function Detail(ctx: Ctx) {
  const { id } = useParams();
  const navigate = useNavigate();
  const canonicalId = id ? (ctx.redirects[id] ?? id) : id;
  const f = ctx.fragrances.find((x) => x.id === canonicalId);
  const [viewer, setViewer] = useState(false);
  const t = copy[ctx.locale];
  const gLabel = genderLabel[ctx.locale];

  useEffect(() => {
    if (id && canonicalId !== id) {
      navigate(`/fragrance/${canonicalId}`, { replace: true });
    }
  }, [canonicalId, id, navigate]);

  if (!f) return <NotFound {...ctx} />;

  const intel = ctx.ratings[f.id];
  const hasImage = Boolean(f.image.localPath || f.image.sourceUrl);
  const isFav = ctx.favorites.includes(f.id);
  const isCompare = ctx.compare.includes(f.id);
  const hasNotes =
    f.notes.top.length > 0 ||
    f.notes.middle.length > 0 ||
    f.notes.base.length > 0;
  const brand = ctx.brands.find((item) => item.nameEn === f.brand || item.id === f.brandId);
  const logo = brandLogo(f.brand);
  const accords = splitAccords(f.mainAccords);
  const noteTiers = [f.notes.top, f.notes.middle, f.notes.base].filter((tier) => tier.length > 0);
  const hasPyramid = noteTiers.length > 1;
  const related = [...f.similar, ...f.alternatives].filter(
    (item, index, list) => list.findIndex((candidate) => candidate.name === item.name) === index,
  );
  const unavailable = ctx.locale === "ar" ? "لم تتوفر معلومات موثوقة حتى الآن" : "No reliable information is available yet";
  const labels = ctx.locale === "ar" ? {
    overview: "نظرة عامة", brand: "العلامة التجارية", rating: "التقييم", fame: "الشهرة",
    rank: "ترتيب الشعبية", specifications: "معلومات العطر", size: "الحجم", family: "العائلة العطرية",
    description: "وصف العطر", scent: "البصمة العطرية", accords: "الطابع العطري", notes: "النوتات العطرية",
    flatNotes: "قائمة النوتات", performance: "الأداء", projection: "الانتشار", usage: "الاستخدام",
    derived: "توصيات مشتقة من بيانات العطر", seasons: "المواسم", occasions: "المناسبات",
    reviews: "التقييمات والشهرة", distribution: "توزيع التقييمات", overallRank: "الترتيب العام",
    brandRank: "الترتيب داخل العلامة", arabRank: "الترتيب بين العطور العربية", methodology: "كيف تُحسب الشهرة؟",
    methodologyText: "مؤشر مستقل عن جودة الرائحة، يُحسب لوغاريتميًا من عدد الأصوات الموثقة والقابلة للمقارنة. لا يُنشأ المؤشر عند غياب أدلة كافية.",
    comparisons: "مقارنات العطور", inspiration: "العطر الأصلي أو مصدر الإلهام", arabAlternatives: "البدائل العربية",
    sameBrand: "بدائل من العلامة نفسها", affordable: "بدائل أقل سعرًا", premium: "بدائل فاخرة",
    sources: "مصادر المعلومات", sourceFields: "المعلومات المستخدمة", sourceType: "تصنيف المصدر",
    verifiedDate: "تاريخ التحقق", manufacturer: "مصدر رسمي", community: "مصدر مجتمعي موثق", retailer: "متجر موثق",
    verifiedRelationship: "علاقة موثقة", reportedRelationship: "تشابه متداول", profileRelationship: "تشابه في البصمة",
    viewSource: "فتح المصدر", current: "هذا العطر", comparisonUnavailable: "لا توجد علاقة مقارنة موثقة لهذا العطر بعد",
    priceSource: "السعر والحجم", ratingSource: "التقييمات والأداء", productSource: "هوية العطر ومعلومات المنتج",
    imageSource: "صورة المنتج", relationSource: "علاقة المقارنة", verified: "موثق", unavailable,
  } : {
    overview: "Overview", brand: "Brand", rating: "Rating", fame: "Fame", rank: "Popularity rank",
    specifications: "Fragrance information", size: "Bottle size", family: "Fragrance family",
    description: "Fragrance description", scent: "Scent profile", accords: "Main accords", notes: "Fragrance notes",
    flatNotes: "Note list", performance: "Performance", projection: "Projection", usage: "Usage",
    derived: "Recommendations derived from fragrance data", seasons: "Seasons", occasions: "Occasions",
    reviews: "Ratings & popularity", distribution: "Rating distribution", overallRank: "Overall popularity rank",
    brandRank: "Brand popularity rank", arabRank: "Arabian fragrance rank", methodology: "How is fame calculated?",
    methodologyText: "A popularity measure separate from scent quality, log-normalized from comparable verified vote counts. It is not assigned without sufficient evidence.",
    comparisons: "Fragrance comparisons", inspiration: "Original or inspiration", arabAlternatives: "Arabian alternatives",
    sameBrand: "Same-brand alternatives", affordable: "More affordable alternatives", premium: "Premium alternatives",
    sources: "Information sources", sourceFields: "Information used", sourceType: "Source classification",
    verifiedDate: "Verification date", manufacturer: "Manufacturer source", community: "Verified community source", retailer: "Verified retailer",
    verifiedRelationship: "Verified relationship", reportedRelationship: "Commonly reported", profileRelationship: "Similar scent profile",
    viewSource: "Open source", current: "This fragrance", comparisonUnavailable: "No documented comparison relationship is available yet",
    priceSource: "Price and size", ratingSource: "Ratings and performance", productSource: "Identity and product information",
    imageSource: "Product image", relationSource: "Comparison relationship", verified: "Verified", unavailable,
  };
  type DetailSource = { url: string; fields: string; type: string; date: string | null };
  const sourceEntry = (url: string, fields: string, type: string, date: string | null): [string, DetailSource] => [url, { url, fields, type, date }];
  const sourceEntries: Array<[string, DetailSource]> = [
    ...(f.officialUrl ? [sourceEntry(f.officialUrl, labels.productSource, labels.manufacturer, f.nameVerification?.verifiedAt ?? null)] : []),
    ...f.sources.map((url) => sourceEntry(url, labels.productSource, labels.retailer, null)),
    ...(f.image.sourceUrl ? [sourceEntry(f.image.sourceUrl, labels.imageSource, f.image.verified ? labels.verified : labels.retailer, null)] : []),
    ...f.prices.filter((item) => item.sourceUrl).map((item) => sourceEntry(item.sourceUrl!, labels.priceSource, labels.retailer, item.verifiedAt)),
    ...(intel?.src ?? []).map((item) => sourceEntry(item.u, labels.ratingSource, labels.community, intel?.dt ?? null)),
    ...related.flatMap((item) => item.sources.map((url) => sourceEntry(url, labels.relationSource, labels.community, null))),
  ];
  const sourceRows = Array.from(new Map<string, DetailSource>(sourceEntries).values());

  return (
    <div className="detail-wrap fragrance-detail-page">
      <Link className="breadcrumb" to="/catalog">
        {ctx.locale === "ar" ? (
          <ArrowRight size={16} aria-hidden="true" />
        ) : (
          <ArrowLeft size={16} aria-hidden="true" />
        )}
        <span>{t.detail.backToCatalog}</span>
      </Link>

      <article className="detail" aria-labelledby="fragrance-title">
        <div className="detail-photo detail-hero-media">
          <button
            type="button"
            onClick={() => setViewer(true)}
            aria-label={`${t.card.zoomPrefix} ${f.nameEn}`}
          >
            <img
              width={480}
              height={480}
              src={imagePath(f)}
              onError={onImgError}
              alt={hasImage ? f.nameEn : t.detail.unavailableNote}
            />
          </button>
          <span>
            {hasImage ? t.detail.zoomHint : t.detail.unavailableNote}
          </span>
        </div>

        <div className="detail-info detail-hero-copy">
          <span className="detail-kicker"><Sparkles size={15} aria-hidden="true" />{labels.overview}</span>
          <Link className="detail-brand" to={`/brand/${encodeURIComponent(f.brand)}`}>
            <span className="detail-brand-logo">
              {logo ? <img src={logo} alt="" width={112} height={48} /> : <span aria-hidden="true">{f.brand.slice(0, 2).toUpperCase()}</span>}
            </span>
            <span><small>{labels.brand}</small><strong>{ctx.locale === "ar" ? brand?.nameAr || f.brand : f.brand}</strong>{ctx.locale === "ar" && brand?.nameAr && <small dir="ltr">{f.brand}</small>}</span>
          </Link>
          <h1 id="fragrance-title">{f.nameAr || f.nameEn}</h1>
          {f.nameAr && (
            <p className="detail-en-sub" dir="ltr">
              {f.nameEn}
            </p>
          )}
          <div className="detail-signal-row">
            <div><small>{labels.rating}</small>{intel?.r != null ? <StarRating rating={intel.r} votes={intel.v} size={17} locale={ctx.locale} showLabel /> : <span className="data-unavailable">{unavailable}</span>}</div>
            <div><small>{labels.fame}</small><strong>{intel?.fs != null ? `${intel.fs} / 100` : unavailable}</strong></div>
            <div><small>{labels.rank}</small><strong>{unavailable}</strong></div>
          </div>

          <div className="detail-actions">
            <button
              type="button"
              className="primary"
              onClick={() => ctx.toggleFavorite(f.id)}
              aria-pressed={isFav}
            >
              <Heart
                size={18}
                fill={isFav ? "currentColor" : "none"}
                aria-hidden="true"
              />
              <span>{isFav ? t.detail.savedFav : t.detail.addFav}</span>
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => ctx.toggleCompare(f.id)}
              aria-pressed={isCompare}
            >
              <ArrowLeftRight size={18} aria-hidden="true" />
              <span>
                {isCompare ? t.detail.addedCompare : t.detail.addCompare}
              </span>
            </button>
          </div>

          <section className="detail-section detail-specification-section" aria-labelledby="specification-title">
          <h2 id="specification-title"><Layers3 size={20} aria-hidden="true" />{labels.specifications}</h2>
          <dl className="detail-specs detail-spec-grid">
            <div>
              <dt>{t.detail.classification}</dt>
              <dd>{gLabel[f.gender]}</dd>
            </div>
            <div>
              <dt>{t.detail.concentration}</dt>
              <dd>{f.concentration || t.detail.unknown}</dd>
            </div>
            <div>
              <dt>{t.detail.releaseYear}</dt>
              <dd>{f.releaseYear || unavailable}</dd>
            </div>
            <div>
              <dt>{labels.size}</dt><dd>{f.bottleSizesMl.length ? f.bottleSizesMl.map((size) => `${size} ml`).join(" · ") : unavailable}</dd>
            </div>
            <div><dt>{labels.family}</dt><dd>{f.family || unavailable}</dd></div>
          </dl>
          <div className="price-variants">
            <h3><WalletCards size={18} aria-hidden="true" />{t.detail.price}</h3>
            {f.prices.length ? f.prices.map((item, index) => <div className="price-variant" key={`${item.sourceUrl}-${index}`}><strong dir="ltr">{priceLabel(item, ctx.locale)}</strong><span>{item.sizeMl ? `${item.sizeMl} ml` : unavailable}</span><span>{item.region}</span>{item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">{hostLabel(item.sourceUrl)} <ExternalLink size={12} aria-hidden="true" /></a> : <span>{unavailable}</span>}</div>) : <p className="data-unavailable">{unavailable}</p>}
          </div></section>

          <section className="detail-section" aria-labelledby="description-title"><h2 id="description-title"><Info size={20} aria-hidden="true" />{labels.description}</h2><p className="detail-description">{(ctx.locale === "ar" ? f.descriptionAr : f.descriptionEn) || (f.descriptionAr ?? f.descriptionEn) || unavailable}</p></section>

          <section className="detail-section scent-profile" aria-labelledby="scent-title"><h2 id="scent-title"><Sparkles size={20} aria-hidden="true" />{labels.scent}</h2>
            <div className="scent-layout"><div><h3>{labels.accords}</h3>{accords.length ? <div className="accord-bars">{accords.map((accord, index) => <div className={`accord-bar accord-tone-${index % 6}`} key={accord}><span aria-hidden="true" /><strong>{accord}</strong><small>{labels.verified}</small></div>)}</div> : <p className="data-unavailable">{unavailable}</p>}</div>
            <div><h3>{labels.notes}</h3>{hasNotes ? hasPyramid ? <div className="pyramid-grid">{[[t.detail.notesTop, f.notes.top], [t.detail.notesMiddle, f.notes.middle], [t.detail.notesBase, f.notes.base]].filter(([, notes]) => (notes as string[]).length).map(([title, notes]) => <div className="pyramid-tier" key={title as string}><small>{title as string}</small><p>{(notes as string[]).join("، ")}</p></div>)}</div> : <div className="flat-note-list"><small>{labels.flatNotes}</small><p>{noteTiers.flat().join("، ")}</p></div> : <p className="data-unavailable">{unavailable}</p>}</div></div>
            <div className="performance-usage"><div><h3><Gauge size={18} aria-hidden="true" />{labels.performance}</h3><dl className="performance-list">{[[t.ratings.longevity, intel?.lg], [t.ratings.sillage, intel?.sg], [labels.projection, null]].map(([name, value]) => <div key={name as string}><dt>{name as string}</dt><dd>{typeof value === "number" ? `${value.toFixed(1)} / 10` : unavailable}</dd></div>)}</dl></div><div><h3><CalendarDays size={18} aria-hidden="true" />{labels.usage}</h3><small className="derived-label">{labels.derived}</small><dl className="performance-list"><div><dt>{labels.seasons}</dt><dd>{f.seasons.length ? f.seasons.join("، ") : unavailable}</dd></div><div><dt>{labels.occasions}</dt><dd>{f.occasions.length ? f.occasions.join("، ") : unavailable}</dd></div></dl></div></div>
          </section>

          <section className="detail-section" aria-labelledby="ratings-title"><h2 id="ratings-title"><Award size={20} aria-hidden="true" />{labels.reviews}</h2>
          {intel ? (
            <div className="ratings-panel">
              <div className="ratings-kpis">
                <div className="kpi-box">
                  <small>{t.ratings.overall}</small>
                  <strong>
                    {intel.r !== null ? `${intel.r.toFixed(2)} / 5` : t.ratings.unavailable}
                  </strong>
                  <span>{t.ratings.aggregatedNote}</span>
                </div>
                <div className="kpi-box">
                  <small>{t.ratings.bayesian}</small>
                  <strong>
                    {intel.wr !== null ? `${intel.wr.toFixed(2)} / 5` : t.ratings.unavailable}
                  </strong>
                  <span>{ctx.locale === "ar" ? intel.ca : intel.ce}</span>
                </div>
                <div className="kpi-box">
                  <small>{t.ratings.fame}</small>
                  <strong>
                    {intel.fs !== null ? `${intel.fs} / 100` : t.ratings.unavailable}
                  </strong>
                  <span>{ctx.locale === "ar" ? intel.fa : intel.fe}</span>
                </div>
              </div>

              <div className="ratings-bars">
                {[
                  { label: t.ratings.scent, val: intel.sc, max: 10 },
                  { label: t.ratings.longevity, val: intel.lg, max: 10 },
                  { label: t.ratings.sillage, val: intel.sg, max: 10 },
                  { label: t.ratings.bottle, val: intel.bt, max: 10 },
                  { label: t.ratings.value, val: null, max: 10 },
                ].map((m) => (
                  <div className="metric-bar-row" key={m.label}>
                    <span>{m.label}</span>
                    <div className="metric-track" aria-hidden="true">
                      <div
                        className="metric-fill"
                        style={{
                          width: m.val !== null ? `${(m.val / m.max) * 100}%` : "0%",
                        }}
                      />
                    </div>
                    <strong>
                      {m.val !== null ? `${m.val.toFixed(1)} / ${m.max}` : t.ratings.unavailable}
                    </strong>
                  </div>
                ))}
              </div>

              <dl className="detail-specs ratings-meta">
                <div>
                  <dt>{t.ratings.votes}</dt>
                  <dd>{intel.v !== null ? intel.v.toLocaleString("en-US") : t.ratings.unavailable}</dd>
                </div>
                <div>
                  <dt>{t.ratings.reviews}</dt>
                  <dd>{intel.rev !== null ? intel.rev.toLocaleString("en-US") : t.ratings.unavailable}</dd>
                </div>
                <div>
                  <dt>{t.ratings.confidence}</dt>
                  <dd>{ctx.locale === "ar" ? intel.ca : intel.ce}</dd>
                </div>
                <div>
                  <dt>{t.ratings.lastUpdated}</dt>
                  <dd dir="ltr">{intel.dt}</dd>
                </div>
                <div>
                  <dt>{t.ratings.sources}</dt>
                  <dd>
                    {intel.src.map((s) => (
                      <a
                        key={s.u}
                        href={s.u}
                        target="_blank"
                        rel="noreferrer"
                        className="rating-source-link"
                      >
                        {s.p} ({s.o}/{s.m}) <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    ))}
                  </dd>
                </div>
                <div><dt>{labels.distribution}</dt><dd>{unavailable}</dd></div>
                <div><dt>{labels.overallRank}</dt><dd>{unavailable}</dd></div>
                <div><dt>{labels.brandRank}</dt><dd>{unavailable}</dd></div>
                <div><dt>{labels.arabRank}</dt><dd>{unavailable}</dd></div>
              </dl>
              <details className="methodology-details"><summary>{labels.methodology}</summary><p>{labels.methodologyText}</p></details>
            </div>
          ) : (
            <p className="data-unavailable">{unavailable}</p>
          )}</section>

          <section className="detail-section" aria-labelledby="comparisons-title"><h2 id="comparisons-title"><ArrowLeftRight size={20} aria-hidden="true" />{labels.comparisons}</h2>
          {related.length ? (
            <div className="detail-comparisons-list">
              {related.map((x) => {
                const simIntel = ctx.ratings[refKey(x.name)];
                const atlasMatch = ctx.fragrances.find((item) => item.nameEn === x.name);
                const relationLabel = x.relationship === "official-inspiration" ? labels.verifiedRelationship : x.relationship === "commonly-reported" ? labels.reportedRelationship : labels.profileRelationship;
                return (
                  <div className="notice detail-comparison-card" key={x.name}>
                    <div className="detail-comparison-media">
                      <img
                        src={alternativeImage(x.name)}
                        onError={onImgError}
                        alt={x.name}
                        width={160}
                        height={180}
                        loading="lazy"
                      />
                    </div>
                    <div className="detail-comparison-body">
                      <b dir="ltr">{x.name}</b>
                      <span className="relationship-pill">{relationLabel}</span>
                      {simIntel && simIntel.r !== null && (
                        <div className="alt-rating-badge">
                          <Star size={12} fill="currentColor" aria-hidden="true" />
                          <span>{simIntel.r.toFixed(2)}/5</span>
                          {simIntel.v !== null && <small>({simIntel.v})</small>}
                        </div>
                      )}
                      <p>{x.priceLabel || unavailable}</p>
                      <div className="comparison-actions">{atlasMatch ? <><button type="button" onClick={() => ctx.toggleFavorite(atlasMatch.id)} aria-pressed={ctx.favorites.includes(atlasMatch.id)}><Heart size={15} fill={ctx.favorites.includes(atlasMatch.id) ? "currentColor" : "none"} aria-hidden="true" />{t.detail.addFav}</button><button type="button" onClick={() => ctx.toggleCompare(atlasMatch.id)} aria-pressed={ctx.compare.includes(atlasMatch.id)}><ArrowLeftRight size={15} aria-hidden="true" />{t.detail.addCompare}</button><Link to={`/fragrance/${atlasMatch.id}`}>{ctx.locale === "ar" ? "عرض التفاصيل" : "View details"}</Link></> : <span className="data-unavailable">{ctx.locale === "ar" ? "مرجع خارجي غير متاح للإضافة" : "External reference cannot be added"}</span>}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="data-unavailable">{labels.comparisonUnavailable}</p>
          )}
          <div className="comparison-gaps">{[labels.arabAlternatives, labels.sameBrand, labels.affordable, labels.premium].map((label) => <div key={label}><strong>{label}</strong><span>{unavailable}</span></div>)}</div></section>

          <section className="detail-section source-section" aria-labelledby="sources-title"><h2 id="sources-title"><ShieldCheck size={20} aria-hidden="true" />{labels.sources}</h2>
          {sourceRows.length ? (
            <div className="source-table">{sourceRows.map((source) => <article key={source.url}><div><strong>{hostLabel(source.url)}</strong><span>{source.type}</span></div><dl><div><dt>{labels.sourceFields}</dt><dd>{source.fields}</dd></div><div><dt>{labels.verifiedDate}</dt><dd>{source.date || unavailable}</dd></div></dl><a href={source.url} target="_blank" rel="noreferrer">{labels.viewSource}<ExternalLink size={14} aria-hidden="true" /></a></article>)}</div>
          ) : (
            <p className="data-unavailable">{unavailable}</p>
          )}</section>
        </div>

        {viewer && (
          <Viewer
            fragrance={f}
            list={[f]}
            onChange={() => {}}
            close={() => setViewer(false)}
            {...ctx}
          />
        )}
      </article>
    </div>
  );
}

function Viewer({
  fragrance: f,
  list,
  onChange,
  close,
  favorites,
  toggleFavorite,
  locale,
}: Ctx & {
  fragrance: Fragrance;
  list: Fragrance[];
  onChange: (f: Fragrance) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const index = list.findIndex((x) => x.id === f.id);
  const move = (n: number) =>
    onChange(list[(index + n + list.length) % list.length]);
  const t = copy[locale];
  const isFav = favorites.includes(f.id);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") move(1);
      if (e.key === "ArrowRight") move(-1);
      if (e.key === "Tab" && ref.current) {
        const controls = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'));
        if (!controls.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = old;
      removeEventListener("keydown", key);
      opener?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.id]);

  return (
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={f.nameEn}
      tabIndex={-1}
      ref={ref}
    >
      <button
        type="button"
        className="viewer-close"
        onClick={close}
        aria-label={t.viewer.close}
      >
        <X aria-hidden="true" />
      </button>
      {list.length > 1 && (
        <>
          <button
            type="button"
            className="viewer-prev"
            onClick={() => move(-1)}
            aria-label={t.viewer.prev}
          >
            <ChevronRight aria-hidden="true" />
          </button>
          <button
            type="button"
            className="viewer-next"
            onClick={() => move(1)}
            aria-label={t.viewer.next}
          >
            <ChevronLeft aria-hidden="true" />
          </button>
        </>
      )}
      <img src={imagePath(f)} onError={onImgError} alt={f.nameEn} />
      <div className="viewer-bar">
        <div>
          <span>{f.brand}</span>
          <h2>{f.nameAr || f.nameEn}</h2>
          {f.nameAr && (
            <p className="viewer-en-sub" dir="ltr">
              {f.nameEn}
            </p>
          )}
          <strong>{priceLabel(f.prices[0], locale)}</strong>
        </div>
        <button
          type="button"
          onClick={() => toggleFavorite(f.id)}
          aria-label={isFav ? t.card.favRemove : t.card.favAdd}
        >
          <Heart fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Brands(ctx: Ctx) {
  const t = copy[ctx.locale];
  const [params, setParams] = useSearchParams();
  const country = params.get("country") || "";
  const q = params.get("q") || "";

  const filteredBrands = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return ctx.brands.filter(
      (b) =>
        (!country || b.countryCode === country) &&
        (!ql ||
          b.nameEn.toLowerCase().includes(ql) ||
          b.nameAr.toLowerCase().includes(ql)),
    );
  }, [ctx.brands, country, q]);

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    setParams(n);
  };

  return (
    <section className="page">
      <PageHead
        eyebrow={t.brands.eyebrow}
        title={t.brands.title}
        text={t.brands.subtitle(filteredBrands.length)}
      />
      <div className="toolbar toolbar-brands">
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => set("q", e.target.value)}
            placeholder={t.catalog.searchPlaceholder}
            aria-label={t.catalog.searchPlaceholder}
          />
          {q && (
            <button
              type="button"
              className="search-clear"
              onClick={() => set("q", "")}
              aria-label={t.viewer.close}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </label>
        <FilterSelect
          label={t.catalog.countryLabel}
          value={country}
          onChange={(v) => set("country", v)}
          options={[
            { value: "", label: t.catalog.allCountries },
            ...Object.entries(COUNTRY_NAMES).map(([code, names]) => ({
              value: code,
              label: ctx.locale === "ar" ? names.ar : names.en,
            })),
          ]}
        />
      </div>
      <div className="brand-grid">
        {filteredBrands.map((b) => {
          const logo = brandLogo(b.nameEn);
          const slug = b.nameEn.toLowerCase().replace(/\s+/g, "-");
          const cName = COUNTRY_NAMES[b.countryCode];
          return (
            <Link
              className="brand-card"
              to={`/brand/${encodeURIComponent(b.nameEn)}`}
              key={b.id}
            >
              <div className={`brand-logo-box brand-logo-${slug}`}>
                {logo ? (
                  <img
                    src={logo}
                    alt={`${b.nameEn} logo`}
                    width={140}
                    height={56}
                    loading="lazy"
                  />
                ) : (
                  <span className="brand-monogram" aria-hidden="true">
                    {b.nameEn.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="brand-card-head">
                <h2>{ctx.locale === "ar" ? b.nameAr || b.nameEn : b.nameEn}</h2>
                {cName && (
                  <span className="country-pill">
                    {ctx.locale === "ar" ? cName.ar : cName.en}
                  </span>
                )}
              </div>
              {ctx.locale === "ar" && b.nameAr && b.nameAr !== b.nameEn && (
                <span className="name-en" dir="ltr">
                  {b.nameEn}
                </span>
              )}
              <p>{t.brands.perfumeCount(b.totalFragrances)}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function refKey(name: string) {
  return (
    "ref:" +
    name
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

function Alternatives(ctx: Ctx) {
  const list = ctx.fragrances.filter((x) => x.similar.length);
  const t = copy[ctx.locale];
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedRef) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedRef(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedRef]);

  const selectedRefIntel = selectedRef ? ctx.ratings[refKey(selectedRef)] : undefined;
  const selectedRefMatches = selectedRef
    ? list.filter((x) => x.similar.some((s) => s.name === selectedRef))
    : [];

  return (
    <section className="page">
      <PageHead
        eyebrow={t.alternatives.eyebrow}
        title={t.alternatives.title}
        text={t.alternatives.subtitle}
      />
      <div className="alternative-grid">
        {list.map((f) => {
          const isCompare = ctx.compare.includes(f.id);
          const arabIntel = ctx.ratings[f.id];
          const refIntel = ctx.ratings[refKey(f.similar[0].name)];
          return (
            <article className="alternative-card" key={f.id}>
              <div className="alternative-pair">
                <Link className="alternative-side" to={`/fragrance/${f.id}`}>
                  <div className="alternative-media">
                    <img
                      src={imagePath(f)}
                      onError={onImgError}
                      alt={f.nameEn}
                      width={220}
                      height={240}
                      loading="lazy"
                    />
                  </div>
                  <div className="alternative-meta">
                    <span className="overline">{f.brand}</span>
                    {f.nameAr && <h2 className="alt-name-ar">{f.nameAr}</h2>}
                    <span className="name-en" dir="ltr">
                      {f.nameEn}
                    </span>
                    {arabIntel && arabIntel.r !== null && (
                      <div className="alt-rating-badge">
                        <Star size={12} fill="currentColor" aria-hidden="true" />
                        <span>{arabIntel.r.toFixed(2)}/5</span>
                        {arabIntel.v !== null && <small>({arabIntel.v})</small>}
                      </div>
                    )}
                  </div>
                </Link>

                <span className="alternative-vs" aria-hidden="true">
                  <ArrowLeftRight size={16} />
                </span>

                <button
                  type="button"
                  className="alternative-side alternative-target alternative-target-btn"
                  onClick={() => setSelectedRef(f.similar[0].name)}
                  aria-label={`${t.alternatives.referenceDetails}: ${f.similar[0].name}`}
                >
                  <div className="alternative-media">
                    <img
                      src={alternativeImage(f.similar[0].name)}
                      onError={onImgError}
                      alt={f.similar[0].name}
                      width={220}
                      height={240}
                      loading="lazy"
                    />
                  </div>
                  <div className="alternative-meta">
                    <h3>{f.similar[0].name}</h3>
                    {refIntel && refIntel.r !== null && (
                      <div className="alt-rating-badge">
                        <Star size={12} fill="currentColor" aria-hidden="true" />
                        <span>{refIntel.r.toFixed(2)}/5</span>
                        {refIntel.v !== null && <small>({refIntel.v})</small>}
                      </div>
                    )}
                  </div>
                </button>
              </div>

              <div className="alternative-card-footer">
                <Link className="primary alt-detail-btn" to={`/fragrance/${f.id}`}>
                  <span>{t.alternatives.viewDetails}</span>
                  {ctx.locale === "ar" ? (
                    <ArrowLeft size={15} aria-hidden="true" />
                  ) : (
                    <ArrowRight size={15} aria-hidden="true" />
                  )}
                </Link>
                <button
                  type="button"
                  className={`secondary ${isCompare ? "selected" : ""}`}
                  onClick={() => ctx.toggleCompare(f.id)}
                >
                  <ArrowLeftRight size={15} aria-hidden="true" />
                  <span>
                    {isCompare ? t.card.compareAdded : t.detail.addCompare}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {selectedRef && (
        <div
          className="ref-modal-backdrop"
          onClick={() => setSelectedRef(null)}
        >
          <div
            className="ref-modal"
            role="dialog"
            aria-modal="true"
            aria-label={selectedRef}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="ref-modal-close"
              onClick={() => setSelectedRef(null)}
              aria-label={t.alternatives.closeModal}
            >
              <X size={20} />
            </button>

            <div className="ref-modal-head">
              <div className="ref-modal-media">
                <img
                  src={alternativeImage(selectedRef)}
                  onError={onImgError}
                  alt={selectedRef}
                />
              </div>
              <div className="ref-modal-info">
                <span className="eyebrow">{t.alternatives.referenceDetails}</span>
                <h2 dir="ltr">{selectedRef}</h2>

                {selectedRefIntel ? (
                  <div className="ref-modal-stats">
                    {selectedRefIntel.r !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.overall}</span>
                        <strong>{selectedRefIntel.r.toFixed(2)} / 5</strong>
                      </div>
                    )}
                    {selectedRefIntel.wr !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.bayesian}</span>
                        <strong>{selectedRefIntel.wr.toFixed(2)} / 5</strong>
                      </div>
                    )}
                    {selectedRefIntel.fs !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.fame}</span>
                        <strong>{selectedRefIntel.fs} / 100</strong>
                      </div>
                    )}
                    {selectedRefIntel.lg !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.longevity}</span>
                        <strong>{selectedRefIntel.lg} / 10</strong>
                      </div>
                    )}
                    {selectedRefIntel.sg !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.sillage}</span>
                        <strong>{selectedRefIntel.sg} / 10</strong>
                      </div>
                    )}
                    {selectedRefIntel.v !== null && (
                      <div className="ref-stat-chip">
                        <span>{t.ratings.votes}</span>
                        <strong>{selectedRefIntel.v.toLocaleString()}</strong>
                      </div>
                    )}
                    {selectedRefIntel.src?.[0]?.u && (
                      <a
                        className="secondary ref-source-link"
                        href={selectedRefIntel.src[0].u}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink size={14} aria-hidden="true" />
                        <span>
                          {selectedRefIntel.src[0].p} — {t.alternatives.viewSource}
                        </span>
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="muted-note">{t.alternatives.noRatingData}</p>
                )}
              </div>
            </div>

            {selectedRefMatches.length > 0 && (
              <div className="ref-modal-matches">
                <h3>{t.alternatives.arabianAlternatives}</h3>
                <div className="ref-match-list">
                  {selectedRefMatches.map((alt) => {
                    const altIntel = ctx.ratings[alt.id];
                    return (
                      <Link
                        key={alt.id}
                        className="ref-match-item"
                        to={`/fragrance/${alt.id}`}
                        onClick={() => setSelectedRef(null)}
                      >
                        <img
                          src={imagePath(alt)}
                          onError={onImgError}
                          alt={alt.nameEn}
                          width={44}
                          height={44}
                        />
                        <div className="ref-match-meta">
                          <span className="overline">{alt.brand}</span>
                          <strong>{alt.nameAr || alt.nameEn}</strong>
                          {alt.nameAr && (
                            <small dir="ltr">{alt.nameEn}</small>
                          )}
                        </div>
                        {altIntel && altIntel.r !== null && (
                          <span className="alt-rating-badge">
                            <Star size={12} fill="currentColor" aria-hidden="true" />
                            <span>{altIntel.r.toFixed(2)}/5</span>
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Rankings(ctx: Ctx) {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "bayesian";
  const t = copy[ctx.locale];

  const tabs = [
    { key: "bayesian", label: t.ratings.tabs.bayesian },
    { key: "fame", label: t.ratings.tabs.fame },
    { key: "reviews", label: t.ratings.tabs.reviews },
    { key: "longevity", label: t.ratings.tabs.longevity },
    { key: "sillage", label: t.ratings.tabs.sillage },
    { key: "oud", label: t.ratings.tabs.oud },
    { key: "tobacco", label: t.ratings.tabs.tobacco },
    { key: "vanilla", label: t.ratings.tabs.vanilla },
    { key: "men", label: t.ratings.tabs.men },
    { key: "women", label: t.ratings.tabs.women },
    { key: "unisex", label: t.ratings.tabs.unisex },
    { key: "trending", label: t.ratings.tabs.trending },
  ];

  const ranked = useMemo(() => {
    if (tab === "trending") return [];
    const withIntel = ctx.fragrances
      .map((f) => ({ f, intel: ctx.ratings[f.id] }))
      .filter((x) => Boolean(x.intel && x.intel.r !== null && (x.intel.v ?? 0) >= 10));

    const filtered = withIntel.filter(({ f, intel }) => {
      if (tab === "oud") return searchText(f).includes("عود") || searchText(f).includes("oud");
      if (tab === "tobacco") return searchText(f).includes("تبغ") || searchText(f).includes("tobacco");
      if (tab === "vanilla") return searchText(f).includes("فانيليا") || searchText(f).includes("vanilla");
      if (tab === "men") return f.gender === "Men";
      if (tab === "women") return f.gender === "Women";
      if (tab === "unisex") return f.gender === "Unisex";
      if (tab === "longevity") return intel.lg !== null;
      if (tab === "sillage") return intel.sg !== null;
      return true;
    });

    return filtered
      .sort((a, b) => {
        if (tab === "fame") return (b.intel.fs ?? 0) - (a.intel.fs ?? 0);
        if (tab === "reviews") return (b.intel.rev ?? 0) - (a.intel.rev ?? 0);
        if (tab === "longevity") return (b.intel.lg ?? 0) - (a.intel.lg ?? 0);
        if (tab === "sillage") return (b.intel.sg ?? 0) - (a.intel.sg ?? 0);
        return (b.intel.wr ?? 0) - (a.intel.wr ?? 0);
      })
      .slice(0, 30);
  }, [ctx.fragrances, ctx.ratings, tab]);

  return (
    <section className="page">
      <PageHead
        eyebrow={t.ratings.rankingsEyebrow}
        title={t.ratings.rankingsTitle}
        text={t.ratings.rankingsSubtitle}
      />

      <div className="notice methodology-box">
        <b>
          <Trophy size={16} aria-hidden="true" /> {t.ratings.methodologyTitle}
        </b>
        <p>{t.ratings.methodologyText}</p>
      </div>

      <div className="ranking-tabs" role="tablist" aria-label={t.ratings.rankingsTitle}>
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            role="tab"
            aria-selected={tab === tb.key}
            className={`ranking-tab ${tab === tb.key ? "active" : ""}`}
            onClick={() => setParams({ tab: tb.key })}
          >
            {tb.key === "trending" && <TrendingUp size={14} aria-hidden="true" />}
            <span>{tb.label}</span>
          </button>
        ))}
      </div>

      {tab === "trending" ? (
        <div className="empty">
          <TrendingUp size={32} aria-hidden="true" />
          <h2>{t.ratings.noTrending}</h2>
        </div>
      ) : ranked.length > 0 ? (
        <div className="leaderboard">
          {ranked.map(({ f, intel }, idx) => (
            <Link
              key={f.id}
              to={`/fragrance/${f.id}`}
              className="leaderboard-row"
            >
              <span className="rank-num">#{idx + 1}</span>
              <div className="leaderboard-thumb">
                <img
                  src={imagePath(f)}
                  onError={onImgError}
                  alt={f.nameEn}
                  width={56}
                  height={64}
                  loading="lazy"
                />
              </div>
              <div className="leaderboard-info">
                <span className="overline">{f.brand}</span>
                {f.nameAr && <h2>{f.nameAr}</h2>}
                <span className="name-en" dir="ltr">
                  {f.nameEn}
                </span>
              </div>
              <div className="leaderboard-metrics">
                <div>
                  <small>{t.ratings.bayesian}</small>
                  <strong>{intel.wr?.toFixed(2)} / 5</strong>
                </div>
                <div>
                  <small>{t.ratings.votes}</small>
                  <strong>{intel.v?.toLocaleString("en-US")}</strong>
                </div>
                <div>
                  <small>{t.ratings.fame}</small>
                  <strong>
                    {intel.fs} ({ctx.locale === "ar" ? intel.fa : intel.fe})
                  </strong>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty text={t.ratings.unavailable} locale={ctx.locale} />
      )}
    </section>
  );
}

function Compare(ctx: Ctx) {
  const list = ctx.compare
    .map((id) => ctx.fragrances.find((x) => x.id === id))
    .filter(Boolean) as Fragrance[];
  const t = copy[ctx.locale];
  const gLabel = genderLabel[ctx.locale];

  return (
    <section className="page">
      <PageHead
        eyebrow={t.compare.eyebrow}
        title={t.compare.title}
        text={t.compare.subtitle}
      />
      {list.length ? (
        <div
          className="compare-table"
          style={{ "--count": list.length } as React.CSSProperties}
        >
          {list.map((f) => (
            <article key={f.id}>
              <button
                type="button"
                className="remove"
                onClick={() => ctx.toggleCompare(f.id)}
                aria-label={t.compare.remove}
              >
                <X size={16} aria-hidden="true" />
              </button>
              <img
                width={240}
                height={190}
                src={imagePath(f)}
                onError={onImgError}
                alt={f.nameEn}
              />
              <Link to={`/fragrance/${f.id}`}>
                <span className="overline">{f.brand}</span>
                {f.nameAr && <h2 className="compare-name-ar">{f.nameAr}</h2>}
                <span className="name-en" dir="ltr">
                  {f.nameEn}
                </span>
              </Link>
              <CompareRow
                label={t.compare.price}
                value={priceLabel(f.prices[0], ctx.locale)}
              />
              <CompareRow
                label={t.compare.pricePerMl}
                value={
                  f.prices[0]?.sizeMl
                    ? `${(f.prices[0].min / f.prices[0].sizeMl).toFixed(2)} ${f.prices[0].currency}`
                    : t.detail.unknown
                }
              />
              <CompareRow
                label={t.compare.classification}
                value={gLabel[f.gender]}
              />
              <CompareRow
                label={t.compare.concentration}
                value={f.concentration || t.detail.unknown}
              />
              <CompareRow
                label={t.compare.sizes}
                value={
                  f.bottleSizesMl.length
                    ? f.bottleSizesMl.join("، ")
                    : t.detail.unknownFem
                }
              />
              <CompareRow
                label={t.compare.accords}
                value={f.mainAccords.join("، ") || t.detail.unknownFem}
              />
              <CompareRow
                label={t.compare.similar}
                value={f.similar[0]?.name || t.compare.notDocumented}
              />
            </article>
          ))}
        </div>
      ) : (
        <Empty
          text={t.compare.empty}
          action={t.compare.emptyAction}
          locale={ctx.locale}
        />
      )}
    </section>
  );
}

function CompareRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="compare-row">
      <small>{label}</small>
      <p>{value}</p>
    </div>
  );
}

function Favorites(ctx: Ctx) {
  const list = ctx.fragrances.filter((x) => ctx.favorites.includes(x.id));
  const input = useRef<HTMLInputElement>(null);
  const t = copy[ctx.locale];

  const download = () => {
    const blob = new Blob(
      [JSON.stringify({ version: 1, favorites: ctx.favorites }, null, 2)],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "arab-perfume-atlas-favorites.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.favorites)) throw Error();
      ctx.setFavorites(
        data.favorites.filter(
          (id: unknown) =>
            typeof id === "string" && ctx.fragrances.some((x) => x.id === id),
        ),
      );
      ctx.notify(t.favorites.importSuccess);
    } catch {
      ctx.notify(t.favorites.importError);
    }
  };

  return (
    <section className="page">
      <PageHead
        eyebrow={t.favorites.eyebrow}
        title={t.favorites.title}
        text={t.favorites.subtitle}
      />
      <div className="favorite-tools">
        <button type="button" className="secondary" onClick={download}>
          <Download size={16} aria-hidden="true" />
          <span>{t.favorites.exportBtn}</span>
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => input.current?.click()}
        >
          <Upload size={16} aria-hidden="true" />
          <span>{t.favorites.importBtn}</span>
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept="application/json"
          onChange={upload}
        />
      </div>
      {list.length ? (
        <div className="cards">
          {list.map((f) => (
            <Card key={f.id} fragrance={f} {...ctx} />
          ))}
        </div>
      ) : (
        <Empty
          text={t.favorites.empty}
          action={t.favorites.emptyAction}
          locale={ctx.locale}
        />
      )}
    </section>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="filter-select" ref={containerRef}>
      <button
        type="button"
        className="filter-select-trigger"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{selected.label}</span>
        <ChevronDown
          size={16}
          className={open ? "rotated" : ""}
          aria-hidden="true"
        />
      </button>
      {open && (
        <ul className="filter-select-menu" role="listbox" aria-label={label}>
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <li
                key={opt.value || "__all__"}
                role="option"
                aria-selected={active}
                className={active ? "active" : ""}
              >
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span>{opt.label}</span>
                  {active && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PageHead({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-head">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}

function Empty({
  text,
  action,
}: {
  text: string;
  action?: string;
  locale: Locale;
}) {
  return (
    <div className="empty">
      <Search size={32} aria-hidden="true" />
      <h2>{text}</h2>
      {action && (
        <Link className="primary" to="/catalog">
          {action}
        </Link>
      )}
    </div>
  );
}

function NotFound(ctx: Ctx) {
  const nav = useNavigate();
  const t = copy[ctx.locale];
  return (
    <section className="page">
      <div className="empty">
        <h1>{t.notFound.title}</h1>
        <p>{t.notFound.text}</p>
        <button type="button" className="primary" onClick={() => nav("/")}>
          {t.notFound.back}
        </button>
      </div>
    </section>
  );
}
