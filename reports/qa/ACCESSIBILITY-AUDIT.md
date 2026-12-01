# Fragrance Details Accessibility Audit

Date: 2026-12-01
Target: `#/fragrance/lattafa-khamrah`

## Verified

- Arabic document direction remains `rtl`.
- Page has a single visible level-one fragrance heading and ordered level-two section headings.
- Favorites and comparison controls use native buttons and expose `aria-pressed` state.
- Decorative Phosphor icons are hidden from assistive technology.
- The product photograph trigger has a descriptive accessible name.
- The viewer exposes `role="dialog"` and `aria-modal="true"`.
- Viewer focus enters the dialog, remains within its controls under Tab and Shift+Tab, and returns to the photograph trigger after Escape.
- Body scrolling is locked only while the viewer is open.
- Required missing fields use readable Arabic copy instead of raw null-like values.
- Controls tested at mobile width remain reachable without horizontal scrolling.

## Remaining verification

- Run axe-core or an equivalent scanner when available.
- Perform NVDA or VoiceOver reading-order testing.
- Measure all text and UI-component contrast ratios against WCAG 2.2 AA thresholds.
- Test browser zoom and text-only zoom at 200%.
- Execute the same keyboard checks in WebKit after the missing host dependency is restored.

No unmeasured WCAG conformance score is claimed.
