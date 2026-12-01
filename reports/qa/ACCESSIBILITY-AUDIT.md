# Accessibility Audit

Date: 2026-12-01
Targets: every discovered route, image viewer, and reference details dialog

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
- Axe-core scans cover WCAG 2 A/AA, WCAG 2.1 A/AA, and WCAG 2.2 AA tags on the homepage, catalog, brands, brand detail, fragrance detail, alternatives, rankings, comparison, favorites, 404, image viewer, and reference dialog.
- The scan found and resolved invalid `aria-controls`, accessible-name/content mismatch, and inverse-surface contrast failures.
- The alternatives reference dialog now receives focus, traps Tab/Shift+Tab, locks body scroll, closes with Escape, and restores the originating trigger.
- Small reference-match metadata now uses the semantic secondary text color after axe measured the former combination at 4.45:1.

## Remaining verification

- Perform NVDA or VoiceOver reading-order testing.
- Test browser zoom and text-only zoom at 200%.
- Execute the same keyboard checks in WebKit after the missing host dependency is restored.

Axe detects only a subset of accessibility defects. No complete WCAG conformance claim is made without assistive-technology and 200% zoom verification.
