# Fragrance Details — Design Brief

## Intent

Turn the fragrance page into a premium editorial dossier: product photography leads, identity is unmistakable, and evidence remains visible without turning the experience into a dense dashboard.

## Users and tasks

- Arabic-first fragrance shoppers comparing identity, price, scent, and performance.
- Researchers checking source provenance and missing evidence.
- Returning visitors saving favorites or building a comparison shortlist.

## Direction

- Preserve the Atlas alabaster, oud, ink, and brass token system. The generic blue palette returned by the design-system search was rejected because it conflicts with the established identity.
- Use an asymmetric desktop hero with a large bottle pedestal and an editorial information ledger.
- Use rules, whitespace, and typographic hierarchy instead of a repeated card grid.
- Keep the photograph as the single bold visual element.
- Use uniform accord bands as non-quantitative indicators; never encode invented percentages.

## Responsive behavior

- Desktop: sticky media column and flowing dossier column.
- Tablet: stacked media and content, two-column evidence groups where space allows.
- Mobile: single column, full-width actions, no horizontal overflow, source records collapsed into readable rows.

## Data integrity

- Verified ratings and fame are displayed independently.
- Unsupported rankings, distributions, projection, and relationship categories show the standard unavailable state.
- A one-tier note list is presented as a flat list, never as an invented pyramid.
- Seasons and occasions are explicitly labeled as derived recommendations.
- Relationship labels reflect the canonical relationship classification only.

## Accessibility

- Native buttons and links, visible focus treatment, pressed state for favorites and compare.
- Logical CSS properties for RTL/LTR.
- Section headings and landmarks provide a navigable document outline.
- The image viewer supports Escape and returns focus to its opener.
- Minimum interactive target is 40–44 px where practical.

## Success criteria

- Complete, partial, multi-price, rated/unrated, related/unrelated, and long-name records remain legible.
- Favorites, comparison, viewer, and external sources work with keyboard and pointer input.
- Desktop and mobile screenshots show no clipping or horizontal scroll.
