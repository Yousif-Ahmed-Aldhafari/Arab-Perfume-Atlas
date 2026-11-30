# Arab Perfume Atlas — Multi-Agent Coordination (`AGENTS.md`)

This file defines shared engineering, data integrity, and workflow rules for both **Antigravity** and **Codex** working on **Arab Perfume Atlas**.

## 1. Branch & Commit Discipline
- **Antigravity branch:** `Antigravity-Work`
- **Codex branch:** Dedicated Codex feature branch branched from the verified commit; never overwrite `Antigravity-Work` or force-push protected branches (`main`).
- Do not merge into `main` without independent QA review and passing `npm run check` + Playwright E2E tests.

## 2. Non-Negotiable Data Integrity Rules
1. **Zero Fabrication:** Never invent ratings, vote counts, fame scores, prices, note positions, release years, perfumers, or alternative relationships. Unavailable fields remain `null` or `"Unknown"`.
2. **Respect Source Restrictions:** Never bypass Cloudflare, CAPTCHAs, HTTP 403/429, or authentication barriers (`scentverdict.com`, `fragrantica.com`, `basenotes.com`). Never cache interstitial/challenge pages as valid product HTML.
3. **Provenance & Derived Data Transparency:**
   - Distinguish `verified-arabic` vs `transliterated-from-en` (`nameArOrigin`).
   - Distinguish `verified-source` vs `derived-from-accords` (`classificationOrigin`).
   - Never classify a fragrance as `researched-no-match` merely because its marketing description lacks an `"inspired by"` phrase; use `pending-research` until explicit external research is documented.
4. **Canonical Synchronization:** `data/fragrances/fragrances.json` `.similar` entries must remain 100% synchronized with `data/relationships/alternatives.json` and `data/reference-fragrances/references.json`.
5. **UI/UX Preservation:** Preserve the Arabic-first RTL experience, Light Mode primary appearance, and design tokens in `assets/design-tokens.css`.

## 3. Exhaustive Research & Identity Rules
1. **Research Beyond Official Sites:** Official manufacturer evidence is preferred, but an absent official field is not a completed research task. Continue through permitted authorized distributors and retailers, established fragrance databases, publications, catalogs/PDFs, archives, public product feeds/APIs, and corroborated community material. Search relevant languages and spelling/brand aliases. Record failed and restricted sources; never bypass access controls.
2. **Field-Level Missingness:** Scan every brand, Arabian fragrance, and international reference for nulls, empty strings/arrays, `Unknown`, placeholders, defaults masking missingness, and incomplete values. Every applicable gap must be tracked as pending, verified, derived, conflicting, unavailable, restricted, or not applicable with attempted-source history.
3. **Canonical Naming:** Display names must identify the real fragrance, not a retailer listing. Keep brand, canonical/official English and Arabic names, collection, flanker, edition, concentration, gender, sizes, identifiers, aliases, historical names, and original retailer title separate. Remove sizes, prices, SKU fragments, promotions, redundant brand/gender/concentration phrases, HTML/encoding debris, and SEO copy only when evidence shows they are not part of the official name.
4. **Arabic Name Integrity:** Prefer an official Arabic name, then a verified Arabic retailer form. Never replace verified Arabic with automated transliteration or translate proprietary names as though official. Preserve alternative spellings as aliases and label provenance (`verified-arabic`, verified retailer, transliterated, literal translation, or unresolved).
5. **Identity Before Enrichment:** Cross-check corrected names against packaging/bottle images, official or authorized listings, identifiers, concentration, release data, notes, and collection. Never attach another similarly named fragrance's image, rating, price, notes, or relationships.
6. **Duplicate Safety:** Detect duplicate real-world identities using normalized multilingual names, aliases, identifiers, image hashes, concentrations, years, notes, and source URLs. Sizes are variants, while supported flankers, editions, reformulations, and materially distinct concentrations remain separate. Merge only with documented evidence, preserve stable IDs where possible, and retain ratings, prices, images, notes, provenance, relationships, favorites, aliases, and redirects.
7. **Evidence Hierarchy:** Prefer manufacturer information, packaging/catalogs, authorized distributors, authorized retailers, established databases, reliable publications, then corroborated community evidence. Search snippets, AI summaries, and unverified marketplaces are discovery leads, not conclusive evidence. Investigate conflicts and store the actual supporting URL for each correction.
8. **Application Verification:** Naming and identity work is incomplete until cards, detail and brand pages, search, rankings, favorites, comparisons, alternatives, image viewer, and Arabic/English RTL search behavior have been checked for malformed titles and regressions.

## 4. Required Naming & Missing-Field Artifacts
Maintain `reports/fragrance-name-audit.json`, `corrected-fragrance-names.csv`, `arabic-name-verification.csv`, `suspicious-fragrance-names.csv`, `fragrance-identity-conflicts.json`, `duplicate-fragrance-audit.json`, `merged-fragrances.json`, `missing-field-inventory.csv`, `external-source-discovery.json`, and `field-provenance-audit.json`. Every name correction must record ID, brand, old/new values, reason, evidence URL, provenance, and verification date.
