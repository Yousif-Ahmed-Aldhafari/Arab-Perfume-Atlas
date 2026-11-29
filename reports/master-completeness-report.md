# Arab Perfume Atlas — Master Completeness Report

**Branch:** `Antigravity-Work`
**Generated:** 2026-11-30
**Baseline Reference:** Commit `1fa5b7f`

---

## 1. Executive Summary & Database Metrics

| Metric | Count (`1fa5b7f`) | Current Verified Count | Missing / Unresolved | Coverage % |
|---|---:|---:|---:|---:|
| **Verified Brands** | `176` | **`176`** | `0` undiscovered in scope | `100.0%` |
| **Brand Logos (`src/assets/brands/`)** | `56` | **`57`** | `119` (documented in `missing-brand-logos.csv`) | `32.4%` |
| **Unique Fragrances** | `9,339` | **`9,339`** | `0` duplicate IDs | `100.0%` |
| **Authentic Fragrance Images** | `9,133` | **`9,136`** | `203` | `97.8%` |
| **Verified Notes Pyramids (`notesMode: "pyramid"`)** | `2,838` | **`3,126`** | `6,213` | `33.5%` |
| **Arabic Accords (`mainAccords`)** | `7,278` | **`7,278`** | `2,061` | `77.9%` |
| **Factual Arabic Descriptions (`descriptionAr`)** | `7,815` | **`7,815`** | `1,524` | `83.7%` |
| **Official English Descriptions (`descriptionEn`)** | `7,514` | **`7,514`** | `1,825` | `80.5%` |
| **Verified Prices (`prices`)** | `7,087` | **`7,087`** | `2,252` | `75.9%` |
| **Verified Gender (`Men`/`Women`/`Unisex`)** | `4,108` | **`4,108`** | `5,231` | `44.0%` |
| **Arabian Fragrance Ratings (Parfumo)** | `236` | **`240`** (`+28` ref = `268` total) | `9,099` | `2.6%` |
| **Atlas Fame Scores (`0–100`)** | `262` | **`268`** (`240` Arabian + `28` Ref) | `9,099` Arabian | `2.6%` |
| **Canonical Alternative Relationships** | `82` (`220` raw `.similar`) | **`110`** (`81` Ref fragrances) | `1,410` pending / `7,819` researched-no-match | `100%` classified |

---

## 2. Priority 0 & Priority 1 Root-Cause Resolutions

1. **Relationship Reconciliation (`reports/relationship-reconciliation.json`):**
   - Audited all `220` `.similar` entries vs `82` canonical entries in `data/relationships/alternatives.json`.
   - Purged `110` marketing-prose false positives (e.g., `"luxury"`, `"desire"`, `"mamoul pastries"`) and reclassified them as `researched-no-match`.
   - Kept `82` legacy + `28` verified new luxury/niche inspirations, added `20` missing reference fragrances (`61` → `81`), and synchronized `data/relationships/alternatives.json` (`110`) === `fragrances.json` `.similar` (`110`) === `db:validate` (`110`).
2. **Parfumo Acquisition Bottleneck (`reports/parfumo-acquisition-gap-audit.json`):**
   - Fixed `parseParfumoPage` missing `<meta itemprop="ratingValue" content="...">` on low-vote Parfumo pages (`262` → `268` verified snapshots).
   - Identified and fixed `973` Cloudflare `'Just a moment...'` interstitials that had been cached during 6x concurrent fetching (`fetchCurlCached` now rejects interstitials without caching or bypassing).

---

## 3. Alternative Research Status Breakdown (`9,339` Fragrances)

- `verified-inspiration`: **`15`**
- `widely-reported`: **`95`**
- `similar-profile`: **`0`**
- `researched-no-match`: **`7,819`**
- `pending-research`: **`1,410`**

---

## 4. Documented Source Restrictions & Blockers

- **ScentVerdict (`scentverdict.com`):** HTTP `403` (Cloudflare / anti-bot protection — respected, never bypassed).
- **Fragrantica (`fragrantica.com`):** HTTP `403` / `429` (rate-limit / anti-bot protection — respected, never bypassed).
- **Basenotes (`basenotes.com`):** HTTP `403` (access restriction — respected, never bypassed).
- **Parfumo (`parfumo.com`):** Accessible within polite rate limits, with `973` pages hitting Cloudflare interstitials when fetched concurrently (`source-access-restricted` in backlog).

---

## 5. Generated Deliverables

- [parfumo-acquisition-gap-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/parfumo-acquisition-gap-audit.json)
- [relationship-reconciliation.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/relationship-reconciliation.json)
- [full-catalog-validation.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/full-catalog-validation.json)
- [missing-brand-logos.csv](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/missing-brand-logos.csv)
- [missing-ratings.csv](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/missing-ratings.csv)
- [missing-fame-scores.csv](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/missing-fame-scores.csv)
- [missing-scent-data.csv](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/missing-scent-data.csv)
- [alternative-research-status.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/alternative-research-status.json)
- [brand-catalog-reconciliation.csv](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/brand-catalog-reconciliation.csv)
- [research-backlog.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/research-backlog.json)
