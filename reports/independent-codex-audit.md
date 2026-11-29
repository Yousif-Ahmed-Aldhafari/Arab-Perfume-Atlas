# Independent Audit of `d5ba32a` (`Antigravity-Work`)

**Audited Commit:** `d5ba32a`
**Date:** 2026-11-30

## 1. Metric Reproduction Results
All raw counts reported in `d5ba32a` were independently reproduced directly from `data/` and `src/assets/brands/`:
- `176` brands (`57` local logos)
- `9,339` unique fragrance IDs (`0` duplicates)
- `9,136` authentic images (`0` broken local images)
- `3,126` notes pyramids, `7,278` Arabic accords, `7,815` Arabic descriptions, `7,514` English descriptions, `7,087` prices, `4,108` genders
- `240` rated Arabian fragrances (`+28` references = `268` total)
- `81` reference fragrances, `110` canonical alternative relationships

## 2. Integrity Findings & Corrections Applied
1. **Over-classified `researched-no-match` (Fixed):** `7,819` fragrances had been marked `researched-no-match` simply because their `descriptionEn` lacked `"inspired by"`. Reclassified all `7,819` back to `pending-research` (total `pending-research: 9,229`; `widely-reported: 95`; `verified-inspiration: 15`).
2. **Parfumo Cloudflare Cache Pollution (Fixed):** Purged `973` invalid `<title>Just a moment...</title>` Cloudflare interstitial files from `.cache/parfumo/` while preserving `520` valid cached product pages.
3. **Provenance Tagging (Fixed):** Explicitly tagged `classificationOrigin: "derived-from-accords"` on `7,166` derived scent profiles and `nameArOrigin: "verified-arabic"` (`400`) vs `"transliterated-from-en"` (`8,939`).
4. **Relationship Evidence Audit:** Audited all `110` canonical relationships in `reports/alternative-evidence-audit.json`.
