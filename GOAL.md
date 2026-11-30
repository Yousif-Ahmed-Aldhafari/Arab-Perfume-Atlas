# Arab Perfume Atlas — Master Completeness Goal (`GOAL.md`)

**Active Branch:** `Antigravity-Work`
**Canonical Database:** `data/brands/brands.json`, `data/fragrances/fragrances.json`, `data/reference-fragrances/references.json`, `data/relationships/alternatives.json`, `data/ratings/snapshots.json`, `data/ratings/intelligence.json`

## Verified Baseline (Post-Batch Acquisition)
- **Verified Brands:** `176` (`60` with locally stored authentic logos)
- **Unique Fragrances:** `13,849` (`0` duplicate IDs)
- **Authentic Fragrance Images:** `13,643` (`98.5%`, `0` broken local images, `0` invalid URLs)
- **Verified Notes Pyramids (`notesMode: "pyramid"`):** `6,148` (`44.4%`)
- **Arabic Accords (`mainAccords`):** `11,720` (`84.6%`)
- **Factual Arabic Descriptions (`descriptionAr`):** `12,415` (`89.6%`)
- **Official English Descriptions (`descriptionEn`):** `11,977` (`86.5%`)
- **Verified Prices (`prices`):** `11,595` (`83.7%`)
- **Verified Gender (`Men`/`Women`/`Unisex`):** `7,307` (`52.8%`)
- **Arabian Fragrance Ratings (Parfumo):** `312` (`+37` international references = `349` total rated)
- **Canonical Alternative Relationships:** `110` across `81` reference fragrances
- **Alternative Research Status:** `verified-inspiration: 15`, `widely-reported: 95`, `pending-research: 13,739`

## Persistent Completion Engine
All remaining actionable gaps and documented source blockers are tracked in:
- [research-backlog.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/research-backlog.json)
- [source-discovery-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/source-discovery-audit.json)
- [rating-acquisition-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/rating-acquisition-audit.json)
- [alternative-evidence-audit.json](file:///mnt/samsungSSD/Downloads/Arab-Perfume-Atlas/reports/alternative-evidence-audit.json)

## Permanent Identity & Internet Research Objective
- Validate the canonical identity and displayed name of every existing and future Arabian/reference fragrance; correct or explicitly document every malformed, misleading, retailer-generated, duplicated, mistranslated, or wrongly assigned name.
- Acquire every obtainable official Arabic name while preserving provenance and search aliases; never present transliteration or literal translation as official Arabic.
- Exhaust reasonable permitted public-internet research across multiple languages and source types when official sites are incomplete. One absent or blocked source never ends an otherwise actionable research task.
- Inventory every applicable missing or placeholder field and pursue ratings, fame, scent, performance, pricing, alternatives, images, logos, brand catalogs, and identity evidence until verified data or a documented evidence-based terminal status exists.
- Reconcile suspected duplicates at real-world fragrance level, not database-ID level, while preserving metadata, relationships, user-facing stability, and redirects.
- Maintain all naming, duplicate, missing-field, provenance, external-source, backlog, and completeness reports required by `AGENTS.md`.

## Completion Gate
The master objective remains active until every fragrance name and suspected duplicate has undergone documented identity review; every applicable empty field has undergone comprehensive research; every obtainable Arabic name, logo, image, rating, fame signal, scent/performance/price datum, alternative, and catalog record is integrated with provenance; unresolved limitations have evidence; no known incorrect name remains undocumented; no fabricated data exists; application behavior is verified; and all automated checks, Playwright tests, and the production build pass.
