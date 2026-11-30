# Motion System

## Principles

Motion communicates state, orientation and hierarchy. It never delays access to content and never runs continuously.

- Standard easing: `cubic-bezier(0.22, 1, 0.36, 1)`.
- Fast interaction: 300 ms.
- Coordinated component: 500 ms.
- Large overlay or editorial transition: 700 ms maximum.
- Animate transform and opacity; avoid layout-property animation.

## Applied behavior

- Navigation underlines grow from the logical start edge.
- The mobile menu fades and translates as one layer; links remain immediately interactive.
- Product bottles receive a restrained image-scale response while the card moves by 4 px.
- Search results appear directly beneath the field and preserve keyboard focus state.
- Buttons use a 2 px lift and a small press scale.
- Viewer, drawers, accord indicators and expandable sources inherit the same duration and easing tokens.

## Reliability

All content is visible without JavaScript animation initialization. There are no unthrottled scroll listeners, permanent parallax effects or catalog-wide staggers. `prefers-reduced-motion: reduce` removes smooth scrolling, transforms and effectively collapses all transition durations.

