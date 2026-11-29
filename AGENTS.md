# Arab Perfume Atlas — Multi-Agent Coordination (`AGENTS.md`)

This file defines shared engineering, data integrity, and workflow rules for both **Antigravity** and **Codex** working on **Arab Perfume Atlas**.

## 1. Branch & Commit Discipline
- **Antigravity branch:** `Antigravity-Work`
- **Codex branch:** Dedicated Codex feature branch branched from the verified commit; never overwrite `Antigravity-Work` or force-push protected branches (`main`).
- Do not merge into `main` without independent QA review and passing `npm run check` + Playwright E2E tests.

## 2. Non-Negotiable Data Integrity Rules
1. **Zero Fabrication:** Never invent ratings, vote counts, fame scores, prices, note positions, release years, perfumers, or alternative relationships. Unavailable fields remain `null` or `"Unknown"`.
2. **Respect Source Restrictions:** Never bypass Cloudflare, CAPTCHAs, HTTP 403/429, or authentication barriers (`scentverdict.com`, `fragrantica.com`, `basenotes.com`). Never cache interstitial/challenge pages as valid product HTML.
3. **Provenance & Derived Data Transparency:**
   - Distinguish `verified-arabic` vs `transliterated-from-en` (`nameArOrigin`).
   - Distinguish `verified-source` vs `derived-from-accords` (`classificationOrigin`).
   - Never classify a fragrance as `researched-no-match` merely because its marketing description lacks an `"inspired by"` phrase; use `pending-research` until explicit external research is documented.
4. **Canonical Synchronization:** `data/fragrances/fragrances.json` `.similar` entries must remain 100% synchronized with `data/relationships/alternatives.json` and `data/reference-fragrances/references.json`.
5. **UI/UX Preservation:** Preserve the Arabic-first RTL experience, Light Mode primary appearance, and design tokens in `assets/design-tokens.css`.
