# Arab Perfume Atlas — Master Completeness Report

**Branch:** `Antigravity-Work`
**Generated:** 2026-11-30
**Baseline Reference:** Commit `d5ba32a` (post-independent audit & reclassification)

---

## 1. Executive Summary & Verified Database Metrics

| Metric | Verified Count | Missing / Pending | Coverage % |
|---|---:|---:|---:|
| **Verified Brands** | **`176`** | `0` undiscovered in scope | `100.0%` |
| **Brand Logos (`src/assets/brands/`)** | **`57`** | `119` (documented in `missing-brand-logos.csv`) | `32.4%` |
| **Unique Fragrances** | **`9,339`** | `0` duplicate IDs | `100.0%` |
| **Authentic Fragrance Images** | **`9,136`** | `203` | `97.8%` |
| **Verified Notes Pyramids (`notesMode: "pyramid"`)** | **`3,126`** | `6,213` | `33.5%` |
| **Arabic Accords (`mainAccords`)** | **`7,278`** | `2,061` | `77.9%` |
| **Factual Arabic Descriptions (`descriptionAr`)** | **`7,815`** | `1,524` | `83.7%` |
| **Official English Descriptions (`descriptionEn`)** | **`7,514`** | `1,825` | `80.5%` |
| **Verified Prices (`prices`)** | **`7,087`** | `2,252` | `75.9%` |
| **Verified Gender (`Men`/`Women`/`Unisex`)** | **`4,108`** | `5,231` | `44.0%` |
| **Arabian Fragrance Ratings (Parfumo)** | **`240`** (`+28` ref = `268` total) | `9,099` | `2.6%` |
| **Atlas Fame Scores (`0–100`)** | **`268`** (`240` Arabian + `28` Ref) | `9,099` Arabian | `2.6%` |
| **Canonical Alternative Relationships** | **`110`** (`81` Ref fragrances) | `9,229` pending research | `100%` classified |

---

## 2. Provenance & Audit Corrections

- **Alternative Research Status (`9,339` total):**
  - `verified-inspiration`: **`15`**
  - `widely-reported`: **`95`**
  - `similar-profile`: **`0`**
  - `researched-no-match`: **`0`** (previous automated `7,819` reclassified honestly to `pending-research`)
  - `pending-research`: **`9,229`**
- **Arabic Name Provenance (`nameArOrigin`):** `verified-arabic`: **`400`**, `transliterated-from-en`: **`8,939`**.
- **Scent Profile Provenance (`classificationOrigin`):** `verified-source`: **`112`**, `derived-from-accords`: **`7,166`**.
- **Parfumo Cache Integrity:** Purged **`973`** Cloudflare `'Just a moment...'` interstitials while preserving **`520`** valid cached pages.

---

## 3. Required Deliverables

- [AGENTS.md](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/AGENTS.md) & [GOAL.md](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/GOAL.md)
- [independent-codex-audit.md](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/independent-codex-audit.md)
- [source-discovery-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/source-discovery-audit.json)
- [rating-acquisition-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/rating-acquisition-audit.json)
- [alternative-evidence-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/alternative-evidence-audit.json)
- [alternative-research-status.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/alternative-research-status.json)
- [parfumo-acquisition-gap-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/parfumo-acquisition-gap-audit.json)
- [relationship-reconciliation.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/relationship-reconciliation.json)
- [full-catalog-validation.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/full-catalog-validation.json)
- [research-backlog.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/research-backlog.json)
