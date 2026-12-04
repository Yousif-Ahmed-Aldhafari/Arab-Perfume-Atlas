# Accessibility Verification — Fragrance Details

- Semantic article, sections, heading hierarchy, description lists, buttons, and links are used.
- Favorite and compare controls publish active state with `aria-pressed`.
- The image viewer has dialog semantics, Escape handling, focus containment, and focus restoration.
- Color is never the sole carrier of rating, relationship, missing-data, or provenance information.
- Responsive checks at 1440 px and 390 px found no horizontal overflow.
- RTL is implemented with logical inline properties; English names and numeric source values retain explicit direction where needed.
- Reduced-motion behavior remains inherited from the global token stylesheet.
