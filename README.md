# IAG Cape Town Grocery Deals & Discounts — M1 Preview

Sample-data preview (no live scraping). Shows Cape Town household staple deals with was/now/save, reward/general sale labels, promo codes, source+last checked, compare view, basket savings calculator, and shop rank.

Visual direction: "Savings Board / Paper Ledger" — local modern sans web fonts, real royalty-free product photos, original shop stamps (no retailer logos), layered paper surfaces and restrained motion. Colour system derives from two brand colours: navy `#101F3E` and ochre `#BB8731`; all surfaces, borders, chips and text tones are mixed from those two.

Reward-card deals carry a prominent notice about signing up directly with the shop, plus clearly labelled illustrative sample cards for the reward programmes present in the sample data. No retailer logo or official card artwork is bundled.

A labelled Household Grocery Monthly Budget preview sits below the deal board. Guest mode keeps compare and basket open; sample sign-in/sign-up uses local React state only. Signed-in view shows sample usual groceries, monthly saving and a six-month projection with the formula spelled out.

**Next real-data step (planned, not built):** accounts, monthly budgets, saved usual groceries and savings history will persist in Neon Postgres. The preview's `monthlyBudgetSummary(deals, usualGroceries)` already accepts a saved usual-groceries list, so the sample list can be swapped for `user_usual_groceries` rows later. See `../M2_INGESTION_PLAN.md` §6a. Keep the local-only sample until Eric reviews; no credentials in chat, code or files, use secure key setup when needed.

PWA: installable manifest, original SVG/PNG icons, theme colour, and a service worker that caches an offline shell. Install metadata is served from `public/manifest.webmanifest`; the service worker lives at `public/sw.js`.

## Run
```bash
npm install
npm run dev      # http://127.0.0.1:4175
npm run build
npm run preview  # http://127.0.0.1:4175 (production build, service worker active)
npm test
```

## Notes
- Data is labelled "Sample data / preview" in the UI.
- No retailer API/scraping in M1; `src/data/sampleDeals.ts` is the swap point for ingested catalogue data.
- Schema-ready fields match PRODUCT_SPEC.md.
- Product photos come from Unsplash and Pexels under their free-use licences; no protected retailer logo assets are bundled. Fonts (DM Sans, Plus Jakarta Sans, IBM Plex Mono) are bundled locally under open licences.
