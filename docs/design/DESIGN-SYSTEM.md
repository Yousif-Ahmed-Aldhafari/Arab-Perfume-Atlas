# Arab Perfume Atlas Design System

## Direction

The selected direction is **Botanical Archive**: a contemporary reference library rather than a shop. Porcelain space, botanical green, mineral dividers and one restrained copper accent allow authentic bottle photography to carry the visual emphasis.

## Foundations

### Colour

| Role | Token | Value |
|---|---|---|
| Canvas | `--bg-canvas` | `#F7F8F5` |
| Surface | `--bg-surface` | `#FFFFFF` |
| Pedestal | `--bg-pedestal` | `#E7ECE8` |
| Primary action | `--p-oud-800` | `#183D32` |
| Strong text | `--text-primary` | `#17211D` |
| Muted text | `--text-muted` | `#64736C` |
| Border | `--border` | `#E2E8E3` |
| Accent | `--accent` | `#8D462F` |

The accent is reserved for provenance, focus and high-value status. No decorative gradients are used. Dark mode is supported as a secondary user choice, while light mode remains the primary art direction.

### Typography

- Arabic: IBM Plex Sans Arabic, weights 400–700.
- Latin: Manrope, weights 400–700.
- Arabic receives natural spacing; letter spacing is never forced.
- Display sizes use fluid `clamp()` values, with body copy held at a readable 16–18 px.

### Spacing and shape

The supported spacing rhythm is 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80 and 96 px. Product pedestals use 2–4 px corners; controls use 4–8 px; pills are restricted to tags and counts. This avoids the previous “every item is a rounded card” effect.

## Component rules

- Header: translucent porcelain, 44 px minimum controls, visible active underline.
- Buttons: solid botanical primary, outlined secondary, clear focus and pressed states.
- Product cards: unboxed editorial composition with a mineral photograph pedestal.
- Search: combobox semantics, Arabic/English matching, keyboard arrows, Enter and Escape.
- Rankings: open rows rather than dashboard tiles; rating and fame remain separate.
- Dialogs and viewer: focusable, Escape-close, labelled icon controls, opaque fallback.
- Empty states: actionable and factual; unavailable data is never rendered as zero.
- Icons: Phosphor only, keeping stroke weight and optical sizing consistent.

## Responsive behavior

The desktop header becomes a full-viewport mobile navigation. Editorial two-column layouts stack below 820 px. Comparison and data-dense sections preserve meaning with horizontal scrolling or stacked labels; no viewport is permitted to create page-level horizontal overflow.

