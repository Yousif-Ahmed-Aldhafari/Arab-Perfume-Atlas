# Performance Report

Measured on 2026-12-01 against the production Vite build using headless Google Chrome at 1440 × 900. These are laboratory observations, not real-user field data.

## Build output

- JavaScript: 547.22 kB minified / 148.31 kB gzip.
- CSS: 52.20 kB minified / 9.36 kB gzip.
- Build completed in 6.43 seconds.
- Vite reports the JavaScript entry as larger than its 500 kB advisory threshold.

## Local production-preview sample

- TTFB: 25 ms.
- DOMContentLoaded: 1,699 ms.
- Load: 1,701 ms.
- First Contentful Paint: 2,016 ms.
- Requests: 16.
- Transferred resources reported by the browser: 3,635 kB, dominated by real catalog imagery and fonts.
- Layout overflow: zero at all eight requested widths in the route sweep.

The sample is local and cannot establish public-network Core Web Vitals. LCP, INP and field CLS require deployment telemetry or a repeatable Lighthouse environment; they are not claimed here.

## Improvements in this redesign

- Product images outside the initial viewport retain native lazy loading.
- Image dimensions are reserved to limit shifts.
- Catalog pagination prevents thousands of cards from mounting together.
- Motion uses opacity/transform and has a reduced-motion path.
- No additional animation runtime was installed; CSS is sufficient for the implemented motion.
- Lucide was removed when Phosphor became the single icon library.

## Known limitation and next optimization

The monolithic `App.tsx` and eagerly imported catalog assets keep the entry bundle over the advisory threshold. Route-level lazy imports and a generated search index are the next safe optimization. They were not introduced in this pass because they materially change data-loading architecture and require separate regression coverage with the full catalog.

