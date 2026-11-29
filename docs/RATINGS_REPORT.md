# Arab Perfume Atlas — Global Fragrance Ratings, Fame & Popularity Intelligence System

**Phase 15 Completion Report**
- **Branch:** `Antigravity-Work`
- **Generated:** 2026-11-29
- **Primary Source:** [Parfumo](https://www.parfumo.com/) (verified public `AggregateRating` structured metadata)

---

## 1. Executive Summary

Arab Perfume Atlas has been extended with an evidence-based global fragrance rating, Bayesian weighted ranking, Atlas Fame Score (`0–100`), performance metrics, and dynamic leaderboards (`/rankings`) covering both Arabian fragrances and international reference fragrances. All collected values are derived strictly from verified public Parfumo metadata without fabricated scores or anti-bot bypasses.

---

## 2. Source Research & Compliance Summary

| Source | Status | Handling |
|---|---|---|
| **Parfumo (`parfumo.com`)** | HTTP 200 via `curl -4` | Used as primary verified source (`AggregateRating`: `ratingValue`, `ratingCount`, `reviewCount`, `scent`, `durability`, `sillage`, `bottle`, `data-p_id`). |
| **Fragrantica / Basenotes / Parfumalia / Fragranxe / Parfumedia** | Blocked / timed out (`403` / `429` / timeout) | Respected restrictions; skipped without bypassing CAPTCHAs or anti-bot protections. |
| **Secondary / Imported Ratings** | Excluded from independent vote aggregation | Prevented double-counting; all platform values remain attributable to their original source. |

---

## 3. Data Coverage & Acquisition Metrics

Measured from [`reports/ratings/coverage.json`](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/ratings/coverage.json) and `scripts/ratings/acquire-parfumo.ts`:

- **Total Fragrances in Catalog:** `6,574`
- **Total Verified Rated Entries:** `91`
  - **Arabian Fragrances Rated:** `65`
  - **International Reference Fragrances Rated:** `26`
- **With Longevity Rating:** `72`
- **With Sillage Rating:** `72`
- **With Atlas Fame Score:** `91`
- **With Trending Score:** `0` (honestly left `null` because `< 2` historical snapshot dates currently exist)
- **Parfumo Index Coverage:** `60` brand pages indexed (`2,742` Parfumo URLs), `898` matched perfumes, `260` fetched pages cached in `.cache/parfumo/`, `5,737` unmatched entries logged in `reports/ratings/unresolved.json`.

---

## 4. Database Architecture

- **Historical Snapshots:** Stored in `data/ratings/snapshots.json` preserving `fragranceId`, `sourcePlatform`, `sourceFragranceId`, `sourceUrl`, `overallRating`, `maximumRating`, `normalizedRating`, `voteCount`, `reviewCount`, `scentRating`, `longevityRating`, `sillageRating`, `projectionRating`, `bottleRating`, `valueRating`, `popularityRank`, `collectionCount`, `wishlistCount`, `favoriteCount`, `trendScore`, `dataOrigin`, `collectedAt`, and `verificationStatus`. Unavailable metrics remain `null`.
- **Computed Intelligence:** Stored in `data/ratings/intelligence.json` and exported for the frontend to `public/data/atlas-ratings.json`.

---

## 5. Rating Normalization, Bayesian Ranking & Fame Score

Implemented in [`src/ratingsMath.ts`](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/src/ratingsMath.ts) and `scripts/ratings/compute-intelligence.ts`:

1. **5-Point Normalization:**
   $$\text{Normalized Rating} = \left(\frac{\text{Source Rating}}{\text{Maximum Source Rating}}\right) \times 5$$
   Original source ratings (e.g., Parfumo `7.9/10`) are preserved alongside normalized 5-point values (`3.95/5`).

2. **Bayesian Weighted Ranking (WR):**
   $$\text{WR} = \left(\frac{v}{v + m}\right) R + \left(\frac{m}{v + m}\right) C$$
   - $m = 25$ (minimum vote threshold)
   - $C = 3.866$ (population mean of normalized ratings)
   - Sample-size confidence tiers: `insufficient` (`< 10`), `limited` (`10–99`), `moderate` (`100–999`), `large` (`1,000–4,999`), `very-large` (`>= 5,000`).

3. **Atlas Fame Score (`0–100`):**
   Logarithmic composite derived from independent vote count and written review count.

4. **Trending Intelligence:**
   Requires $\ge 2$ distinct historical snapshot dates; currently `null` across all entries to avoid fabricating trend deltas.

---

## 6. UI/UX & Frontend Integration

- **Arabic-First RTL & Light Mode:** Preserved across all new surfaces (`src/App.tsx`, `src/i18n.ts`, `src/styles.css`).
- **Rankings Page (`/rankings`):** Added `التصنيفات` (`Rankings`) navigation link and 12 dynamic tabs (`bayesian`, `fame`, `reviews`, `longevity`, `sillage`, `oud`, `tobacco`, `vanilla`, `men`, `women`, `unisex`, `trending`) with an explicit Bayesian methodology notice.
- **Detail Page (`التقييمات والشهرة`):** Displays normalized rating, Bayesian WR, Fame Score, progress bars for Scent, Longevity, Sillage, Bottle Design, and Value-for-Money (`غير متوفر` when `null`), vote/review counts, sample-size confidence label, last updated date, and source attribution link.
- **Catalog, Cards & Alternatives:** Added rating/fame pills on cards, rating/fame/longevity/sillage sort options in the Catalog, and side-by-side rating badges on the Alternatives comparison view.

---

## 7. Automation, Validation & Verification

- **Automation:** `.github/workflows/refresh-ratings.yml` scheduled weekly (Sundays) + manual dispatch.
- **Validation & Build (`npm run check`):**
  - `eslint .`: 0 errors
  - `tsc -b`: 0 errors
  - `vitest run`: `2` test files, `7` tests passed (`src/ratings.test.ts` 3/3 + `src/lib.test.ts` 4/4)
  - `data:validate`: 112 records, 0 errors
  - `db:validate`: 151 brands, 6,574 fragrances, 61 refs, 82 relationships, 0 errors
  - `ratings:validate`: 91 snapshots, 91 items, 0 errors
  - `vite build`: succeeded (`dist/assets/index-BSUygs7-.css` 33.82 kB, `dist/assets/index-CjCyIaMz.js` 467.30 kB)
- **End-to-End Tests (`npx playwright test e2e/app.spec.ts --project=chromium`):** `2` passed.
- **Visual Verification:** Inspected `plans/screenshots/after/rankings-desktop.png` and `plans/screenshots/after/detail-ratings.png`; confirmed `rankCount: 30`, `altBadges: 66`, and `overflow320: false` (no mobile horizontal overflow).
