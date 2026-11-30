# Arab Perfume Atlas — Master Completeness Report

**State audited:** 2026-12-01  
**Canonical data commit:** `340cbf6` plus currently preserved, uncommitted acquisition work  
**Status:** Active and incomplete. This report intentionally does not describe current coverage as final.

## Current canonical metrics

| Metric | Current count | Notes |
|---|---:|---|
| Brands | 176 | 60 locally stored brand assets |
| Fragrances | 12,994 | Post Priority-0 deduplication; lower than the 13,849 raw-ID baseline because IDs were not treated as real-world identities |
| Records with an image path or source URL | 12,793 | 12,790 currently marked verified; permission status remains field-specific |
| Notes pyramids | 5,767 | No note positions were inferred merely to increase coverage |
| Arabic accords | 10,927 | At least one `mainAccords` value |
| Arabic descriptions | 11,588 | Non-empty canonical field |
| English descriptions | 11,223 | Non-empty canonical field |
| Records with prices | 10,884 | 10,805 have at least one price source URL |
| Verified gender classification | 6,906 | Excludes `Unknown` |
| Raw Parfumo snapshots | 453 | Preserved as acquisition evidence; not all are identity-eligible |
| Identity-eligible rating intelligence | 211 | 177 Arabian and 34 reference IDs after source-specific review and quarantine |
| Identity-quarantined snapshots | 242 | Retained raw and excluded from ratings, fame, rankings, and public output; includes 112 confirmed mismatches |
| Canonical alternative classifications completed | 110 | All other records remain pending unless individually evidenced |

## Identity and scope audit

The deterministic audit covers all 12,994 records and produces the required artifacts in `reports/`.

- 5,659 records have at least one suspicious naming signal requiring individual investigation.
- 823 are high-severity leads.
- 431 records tagged `productCategory: fragrance` contain deodorant, body, shower, or hair-product language and require Priority-0 scope reconciliation.
- 152 names contain literal HTML entities; six additional mojibake cases were identified in read-only review.
- 74 normalized duplicate groups are candidates only. No automatic merge is authorized by normalization alone.
- All 12,994 records have at least one applicable missing field or unfinished research classification in the current inventory.

Artifacts:

- `fragrance-name-audit.json`
- `suspicious-fragrance-names.csv`
- `arabic-name-verification.csv`
- `duplicate-fragrance-audit.json`
- `fragrance-identity-conflicts.json`
- `missing-field-inventory.csv`
- `field-provenance-audit.json`

## Parfumo reconciliation

The earlier 3,468 / 2,651 / 349 narrative is not a reproducible current population and must not be cited as current evidence.

| Population | Current reproducible count |
|---|---:|
| Cached brand directory pages | 277 |
| Unique indexed URLs | 3,608 |
| Unique normalized lookup keys | 3,468 |
| Current targets | 13,075 |
| Matched targets | 2,342 |
| Unmatched targets | 10,733 |
| Cached product pages | 903 |
| Cached pages with ratings | 453 |
| Valid cached pages without rating metadata | 450 |
| Matched but uncached targets | 1,454 |
| Current challenge/interstitial cache pages | 0 |
| Brands without a configured mapping | 43 |
| Truncated cache filename collisions | 6, affecting multiple target IDs |

Only 530 target matches are exact or exact after removing a brand prefix. The remaining 1,812 target matches use substring rules and are not sufficient proof of identity. Among the 453 stored rating snapshots, 193 have exact-method identity matches and 260 are associated with fuzzy match paths; 119 of the fuzzy group have token overlap below 0.5 and require priority review. One hundred thirty fuzzy snapshots have now undergone individual source review: 18 were verified and 112 were rejected. Thirty-two rejected Armaf records are also Priority-0 scope conflicts: 17 bath/body products and 15 multi-product gift or travel sets currently represented as individual fragrance records. Five rejected Amouage records add three bath/body products and two gift sets; five Ajmal bundles or duo packs, eight Swiss Arabian bundle or separately ingested miniature records, twenty-four Lattafa home/personal-care, miniature-collection, or gift-set products, one Anfasic body spray, ten Ard Al Zaafaran home/personal-care or bundle records, eight Orientica body-mist, gift-set, multipack, or dual-size records, and two Al Wataniah body mists bring the documented non-standalone scope-conflict population to 95. Seventeen further rejections are wrong-flanker, historical-edition, URL-reuse, or other identity mismatches rather than product-scope conflicts. The 242 unresolved or rejected fuzzy snapshots remain in the immutable raw collection but are source-specifically excluded from rating intelligence, fame, rankings, and public output.

The replacement auditor is read-only. It no longer mutates `data/ratings/snapshots.json` while claiming to audit it.

## Brand logo research

Ten missing-logo candidates now have first-party storefront and direct asset evidence in `logo-source-candidates.json`: Yas Perfumes, Ghawali, Khaltat, Maison Anthony Marmin, Arcadia by Amna, Junaid Perfumes, Khadlaj Niche, Taif Al Emarat, Ramasat, and Al Absar.

All returned valid PNG assets from official storefront HTML. They remain `authenticity-verified-permission-pending`; public accessibility is not treated as an open reuse license. Khadlaj Niche additionally requires confirmation that the parent Khadlaj mark is the intended brand identity.

## Active blockers and next controls

1. Continue individual review of the 242 quarantined fuzzy-derived rating matches and remove entries from quarantine only when fragrance identity evidence is recorded.
2. Replace substring acceptance with brand-aware, category-compatible scored candidates.
3. Persist a collision-safe per-run Parfumo manifest containing target ID, URL, match method, score, page title, outcome, and timestamp.
4. Reconcile the 431 product-scope conflicts before further catalog growth.
5. Review the 74 duplicate candidate groups with source, image, concentration, size, price, rating, and relationship preservation plans.
6. Obtain a supported reuse basis before locally storing the ten newly authenticated logo candidates.
7. Continue field-level research for every row in `missing-field-inventory.csv`; an empty field is not considered investigated merely because a report exists.

## Verification

- Identity report generator: passed ESLint and produced parseable JSON/CSV artifacts.
- Parfumo audit: passed ESLint and reproduced the counts above from current cache and canonical data.
- Unit tests: 12 passed, including source-specific identity quarantine behavior.
- Ratings validator: 453 raw snapshots, 242 quarantine entries, and 211 intelligence items checked with zero errors.
- Database validator: 176 brands, 12,994 fragrances, 81 references, 110 relationships, zero reported structural errors.

The final acceptance gate is **not met**. Research reports are checkpoints, not substitutes for completing the underlying investigations.
