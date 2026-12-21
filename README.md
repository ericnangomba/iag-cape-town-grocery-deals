# IAG Cape Town Grocery Deals & Discounts

A household grocery tool for Cape Town. Compare sourced, time-limited prices, plan a basket with loyalty and multipack rules, and keep a private budget and purchase ledger on your device. The app works without a login or a database.

## Run locally

```sh
npm ci
npm run verify
npm run preview
```

Deploy the generated `dist/` folder, not the repository root. Vercel and Netlify build configurations are included. For GitHub Pages, use a Vite artifact deployment with `vite build --base=/iag-cape-town-grocery-deals/` instead of serving unbuilt repository files. Update the preview/live link only after verifying the selected deploy.

## Maintain the offer board

`public/offers.json` is a small, manually verified catalogue. The initial records link to Shoprite and Checkers' official Western Cape leaflets, 7–27 December 2026, pages 1 and 7. This is not a live stock feed or a permission to scrape. Refresh the file before promotions expire. If no current offers can be verified, leave the list empty rather than extending dates.

Check the original retailer page, the exact brand and pack, geographic exclusions, whether a card is required, applicable dates and multibuy quantity. Use one row per exact offer; exclude mixed-product offers unless the single-item rules are unambiguous. All amounts are integer South African cents, and `price` is the cost for the full group of `count` packs. `reference` is optional and must cover the same group, never a guessed baseline. Do not add unsupported stock guarantees or chances to win as discounts. Test the feed with `npm run verify` and rerun the main mobile journey before sharing.

## Family data and release boundaries

The budget, preferences and explicitly recorded purchases stay in browser storage. In-app matches show when the app is open; no background push, email, SMS, sign-in, family sharing or cross-device sync. The offline shell keeps the budget usable, but deliberately does not present cached offers offline. Plain-text backup exports should be kept private. The ledger counts recorded purchases and compares them only against a regular price the household entered for the same items.

Before a public rollout, rotate the previously exposed Neon role credential and review historical Git objects separately. This build does not need Neon or any production secret.
