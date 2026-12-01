# Fragrance Details UI Test Execution

Date: 2026-12-01
Branch: `design/premium-redesign-v2`
Commit tested before changes: `447fbe5`

## Scope

This execution targeted the production fragrance details page and its full-screen image viewer. It used the real Khamrah catalog record because it includes ratings, fame, a documented comparison, a product photograph, a price, and several intentionally unavailable fields.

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

## Tested interactions

- Favorites and comparison active/inactive states.
- Viewer open, Escape close, body scroll locking, Tab/Shift+Tab focus containment, and opener focus restoration.
- External source visibility and classification.
- Required section visibility with unavailable-data states.
- RTL document direction.
- Horizontal overflow at 320×568, 390×844, 768×1024, and 1440×900.
- Raw missing-value leak scan for `undefined`, `null`, and `NaN`.

## Evidence

- Before: `reports/qa/screenshots/fragrance-details/khamrah-desktop-before.png`
- Before mobile: `reports/qa/screenshots/fragrance-details/khamrah-mobile-before.png`
- After: `reports/qa/screenshots/fragrance-details/khamrah-desktop-after.png`
- After mobile: `reports/qa/screenshots/fragrance-details/khamrah-mobile-after.png`
- Regression suite: `e2e/fragrance-detail.spec.ts`

## Limitations

- The current production catalog contains no record with more than one `prices` entry, so the multi-price renderer is implemented but cannot yet be exercised end-to-end with a genuine record.
- Automated axe-core testing was not available in the current dependency set. Keyboard and semantic checks were performed through Playwright; a full screen-reader and automated WCAG scan remains required by the master QA goal.
- WebKit was attempted and failed before page creation because the local MiniBrowser cannot load `libavif.so.16`. No WebKit application result is claimed.
