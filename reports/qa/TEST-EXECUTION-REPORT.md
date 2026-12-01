# Fragrance Details UI Test Execution

Date: 2026-12-01
Branch: `design/premium-redesign-v2`
Commit tested before changes: `447fbe5`

## Scope

This execution targeted the production fragrance details page and its full-screen image viewer. It used the real Khamrah catalog record because it includes ratings, fame, a documented comparison, a product photograph, a price, and several intentionally unavailable fields.

A continuation pass also verified the brand journey reached from fragrance cards. It corrected the generic `/brand/:brand` route and the catalog's cross-currency price ordering without introducing exchange-rate estimates.

## Results

| Check | Result |
|---|---|
| Chromium full regression suite | 10/10 passed |
| Chromium detail suite | 3/3 passed |
| Firefox detail suite | 3/3 passed |
| WebKit detail suite | Not executed: `libavif.so.16` host dependency missing |
| Unit tests | 10/10 passed |
| Lint | Passed |
| TypeScript | Passed |
| Data validators | Passed with zero errors |
| Production build | Passed |
| Brand route suite | 3/3 Chromium; 3/3 Firefox |
| Search/filter suite | 5/5 Chromium; 4/4 Firefox (touch sizing is Chromium-only) |
| Current full Chromium regression | 33/33 passed |
| Alternatives suite | 3/3 Chromium; 3/3 Firefox |
| Axe route/dialog suite | 12/12 Chromium after remediation |

## Tested interactions

- Favorites and comparison active/inactive states.
- Viewer open, Escape close, body scroll locking, Tab/Shift+Tab focus containment, and opener focus restoration.
- External source visibility and classification.
- Required section visibility with unavailable-data states.
- RTL document direction.
- Horizontal overflow at 320×568, 390×844, 768×1024, and 1440×900.
- Raw missing-value leak scan for `undefined`, `null`, and `NaN`.
- Brand identity, facts, collections state, rankings, and catalog rendering.
- Brand-to-catalog filtering, unknown-brand recovery, and responsive overflow.
- Currency-aware price ordering that never compares unlike currency amounts directly.
- Debounced catalog and brand search with useful browser Back behavior.
- Case-insensitive and whitespace-tolerant catalog queries.
- All 89 canonical normalized accords exposed through a data-driven filter.
- Critical catalog touch targets measured at a minimum of 44×44 CSS pixels.
- All 110 canonical alternative relationships rendered with localized classification and verification state.
- Automated WCAG A/AA checks across every discovered route and both dialogs.
- Reference-dialog focus containment, scroll locking, Escape close, and opener restoration.

## Evidence

- Before: `reports/qa/screenshots/fragrance-details/khamrah-desktop-before.png`
- Before mobile: `reports/qa/screenshots/fragrance-details/khamrah-mobile-before.png`
- After: `reports/qa/screenshots/fragrance-details/khamrah-desktop-after.png`
- After mobile: `reports/qa/screenshots/fragrance-details/khamrah-mobile-after.png`
- Regression suite: `e2e/fragrance-detail.spec.ts`
- Brand desktop: `reports/qa/screenshots/brand-details/lattafa-desktop.png`
- Brand mobile: `reports/qa/screenshots/brand-details/lattafa-mobile.png`
- Brand regression suite: `e2e/brand-detail.spec.ts`
- Search/filter regression suite: `e2e/search-filters.spec.ts`
- Alternatives regression suite: `e2e/alternatives.spec.ts`
- Accessibility regression suite: `e2e/accessibility.spec.ts`

## Limitations

- The current production catalog contains no record with more than one `prices` entry, so the multi-price renderer is implemented but cannot yet be exercised end-to-end with a genuine record.
- Automated axe-core testing was not available in the current dependency set. Keyboard and semantic checks were performed through Playwright; a full screen-reader and automated WCAG scan remains required by the master QA goal.
- WebKit was attempted and failed before page creation because the local MiniBrowser cannot load `libavif.so.16`. No WebKit application result is claimed.
