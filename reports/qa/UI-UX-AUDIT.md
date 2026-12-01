# UI/UX Audit

Date: 2026-12-01
Branch: `design/premium-redesign-v2`

## Evidence base

This is a living audit of the local redesign, not the older remote snapshots. Evidence comes from rendered Chromium and Firefox tests, responsive screenshots, source inspection, the canonical production data bundle, and the defect-specific regression suites. WebKit remains unverified because the host MiniBrowser cannot load `libavif.so.16`.

## Route inventory

The router currently exposes `/`, `/catalog`, `/brands`, `/brand/:brand`, `/fragrance/:id`, `/alternatives`, `/rankings`, `/compare`, `/favorites`, and the wildcard 404 route. The catalog also represents search and filtered result states through query parameters.

## External known-finding reconciliation

| Finding | Current classification | Evidence / next action |
|---|---|---|
| UI-001 Detail ratings missing | Already resolved | Detail renders sourced overall rating and votes or an honest unavailable state. |
| UI-002 Fame/popularity missing | Already resolved | Fame score is separate from rating; unsupported rank stays unavailable. |
| UI-003 Bottle sizes missing | Already resolved | All `bottleSizesMl` values render in specifications. |
| UI-004 Reviews section missing | Resolved in `dc3269d` | Dedicated licensed-review unavailable state is always present. |
| UI-005 Description missing | Already resolved | Arabic/English description section remains visible with an honest fallback. |
| UI-006 Rankings route missing | Not reproducible | `/rankings` exists and is covered by browser regression. |
| UI-007 Viewer focus lifecycle missing | Resolved in `dc3269d` | Focus trap, Escape, scroll lock, and opener restoration pass in Chromium and Firefox. |
| UI-008 Only first alternative shown | Resolved | The index now flattens and renders every canonical relationship; all 110 pass in Chromium and Firefox. |
| UI-009 Price sort assumes a price | Already resolved | Missing prices sort last. |
| UI-010 Brand details missing | Resolved in `fd168d3` | Dedicated data-backed brand route and regression suite added. |
| UI-011 Hardcoded scent filters | Resolved in current batch | 89 normalized catalog accords are now derived from canonical data. |
| UI-012 Incomplete English localization | Requires further investigation | A complete Arabic/English route matrix has not yet been executed. |
| UI-013 Card ratings/fame missing | Not reproducible | Cards render separate rating and fame indicators with unavailable states. |
| UI-014 Brand search/filter missing | Not reproducible | Brand name search and country filter are implemented; history behavior is now covered. |
| UI-015 Inconsistent viewer behavior | Requires further investigation | Detail viewer is tested; entry behavior from every supported image context still needs a route matrix. |
| UI-017 Cross-currency price sort | Resolved in `fd168d3` | Values compare only within currency groups. |
| UI-018 Only first price shown | Resolved in `dc3269d` | Detail renders all available price variants. |
| UI-019 Inaccurate unavailable-image state | Requires further investigation | Static missing metadata is handled, but a full broken-URL runtime scan is pending. |
| UI-020 Missing sections disappear | Resolved in `dc3269d` | Required detail headings retain explicit unavailable states. |
| UI-021 Field-level provenance missing | Reproduced | Current source list lacks field mappings and verification dates; open as P1. |
| UI-022 Search history flooding | Resolved in current batch | Debounced replace-state synchronization passes Chromium and Firefox. |
| UI-023 Small touch targets | Resolved in current batch | Critical catalog controls now meet 44×44 CSS pixels and have a bounding-box regression. |
| UI-024 Missing Arabic brand names | Requires data audit | UI falls back without fabrication; canonical Arabic-name coverage must be measured separately. |
| UI-025 Relationship classifications missing | Resolved | Localized type, verification state, and available source count render on index and detail cards. |
| QA-001 Browser coverage insufficient | Partially resolved | Chromium and Firefox suites expanded; WebKit is blocked by a host dependency and mobile emulation coverage remains incomplete. |

## Current visual assessment

The Botanical Luxury system is consistent across the tested homepage, catalog, brand, brand detail, ranking, alternatives, favorites, comparison, fragrance detail, and 404 views. The strongest remaining UX risks are not cosmetic: incomplete alternative evidence presentation, field-level provenance, complete localization coverage, and exhaustive responsive/cross-browser matrices.

## Integrity statement

No catalog facts, ratings, prices, relationships, or provenance values were synthesized during this audit. UI changes derive options from existing canonical records and preserve explicit unavailable states.
