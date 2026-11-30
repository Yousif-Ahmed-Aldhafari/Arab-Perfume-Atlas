# Accessibility Audit

Target: WCAG 2.2 AA.

## Implemented

- Semantic landmarks and a keyboard-visible skip link.
- 44 px minimum primary touch controls.
- Persistent `:focus-visible` treatment using the semantic focus token.
- Arabic `dir="rtl"` and English `dir="ltr"` switching at document level.
- Search combobox with active-descendant, arrow-key, Enter and Escape behavior.
- Meaningful product image alternatives; decorative logos in repeated discovery cards use empty alt text because the adjacent name is authoritative.
- Live-region toast feedback for favorites and comparisons.
- Full-screen viewer has focus entry, keyboard navigation and Escape close.
- Reduced-motion media query and non-animated fallback content.
- Missing rating and price values are omitted or described as unavailable, never displayed as misleading zeroes.

## Verification still required

Automated axe-style checks are not a replacement for manual review. The completion pass records keyboard traversal, zoom, narrow viewport, contrast and supported browser results in `REDESIGN-COMPLETION.md`.

