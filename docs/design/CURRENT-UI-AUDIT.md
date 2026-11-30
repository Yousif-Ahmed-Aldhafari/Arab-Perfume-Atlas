# Current UI audit

## Browser reviewed routes

Home, catalogue, fragrance detail, brands, brand catalogue, alternatives, rankings, favorites, comparison, and not found were inspected in the running application. Baseline captures are stored in `docs/design/screenshots/before/`.

## Diagnosis before fixes

1. The alabaster and brass palette reads as the familiar beige luxury template the owner rejected. It gives every product the same temperature and suppresses colored bottle photography.
2. Noto Naskh display plus Kufi body plus Cormorant plus Jakarta creates four typographic voices. English and Arabic hierarchy do not feel like one brand.
3. The homepage hero uses a standard copy plus collage plus stats composition. It is competent but not memorable and search is absent from the primary moment.
4. Repeated bordered white cards dominate the homepage, catalogue, brands, alternatives, rankings, and empty states. Hierarchy depends on containers rather than composition.
5. Small accord pills, fame pills, and badges create visual gravel and reduce the perceived quality of the photography.
6. The navigation is welded to the viewport edge and the mobile navigation is a dropdown rather than an immersive, accessible panel.
7. Motion is limited to short generic transitions. There is little orientation feedback between discovery states.
8. Filter controls are visually equivalent, with weak grouping and no mobile filter drawer.
9. Product cards allocate substantial space to borders and chips while Arabic and English names compete for attention.
10. The footer is visually detached as a near black block and lacks legal or methodology paths.
11. The catalogue renders only a page of results, which is safe, but the monolithic application bundle and component file limit route level optimization.
12. The image viewer works but has limited focus management, zoom behavior, touch affordance, and transition polish.
13. The detail page contains valuable data but reads as a long form split column; required missing states need stronger, consistent treatment.
14. Several physical directional CSS properties remain and require a logical property audit.
15. The current icon set is Lucide, which is consistent but contributes to the generic application appearance identified by the redesign skill.

## Fix order

Typography and tokens, navigation and feedback states, global layout rhythm, homepage composition, discovery and catalogue, remaining route systems, motion and viewer, accessibility and performance verification.

