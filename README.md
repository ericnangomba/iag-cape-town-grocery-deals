# IAG Cape Town Grocery Deals & Discounts

The public can price-check sourced Cape Town offers and build a planned basket without signing in. A verified email account unlocks private budgeting, a household grocery watchlist and purchase and savings history. The church does not have a household reporting screen. Only completed purchases entered by the household count toward recorded spend and savings.

## Build and test

```sh
npm ci
npm run verify
npm run preview
```

The static preview is guest-only. Full account testing uses the actual PostgreSQL access and Better Auth implementation: point `IAG_TEST_DATABASE_URL` at a **disposable local database named iag_accounts_test**, then run `npm run test:accounts`. That suite sends account emails into an in-process test sink only. Do not run it against a hosted or operational database.

## Production accounts: Vercel + Neon

1. Use a separate Neon database or empty branch with no inherited household records. Rotate any exposed Neon role, check the project ID, and restart the affected compute when safe to close old sessions. Never commit or paste a connection string. Use a **direct**, TLS-verified migration connection from a private operator session; use a distinct, limited application login for the runtime.
2. Set `BETTER_AUTH_URL` to the exact HTTPS app origin, with no trailing slash. Generate a fresh randomly generated Better Auth secret (at least 32 characters). Set `RESEND_API_KEY` and `AUTH_MAIL_FROM` to an authorized sending key and verified sender. Do not use `VITE_*` for any of these.
3. Run `npm run db:migrate` from the private operator shell, with the above settings and `MIGRATION_DATABASE_URL` set to the migration role's URL. On Neon, both URLs should contain `sslmode=verify-full`. The migration creates the Better Auth tables and the household table. The migration URL belongs in the private operator shell only, never in Vercel. Verify the migration on its own branch before pointing a production function at it.
4. As schema owner, grant the separate `iag_app_runtime` role only these privileges (change the role name if yours differs):

```sql
GRANT USAGE ON SCHEMA public TO iag_app_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.iag_auth_user, public.iag_auth_account, public.iag_auth_session,
  public.iag_auth_verification, public.iag_auth_rate_limit, public.iag_household
TO iag_app_runtime;
```

5. Set **only** the runtime-role `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY` and `AUTH_MAIL_FROM` in Vercel Production. Redeploy. Verify a real test delivery, private savings on a second browser, guest access after sign-out and password reset. Never reuse production settings or databases for a public PR preview.
6. If account configuration is absent, the account API fails closed and guest comparison still works. Static Netlify/GitHub Pages builds deliberately do not provide account access; use the Vercel URL for the full app. Use GitHub Pages only for a redirect to the canonical Vercel site, not a second account host.

Household data is not stored in browser caches. The service worker only stores the app shell, not offers, personal data or API responses. Account edits only sync when saved. Conflicting edits on two devices are rejected rather than overwriting a newer record. Users can export or clear their household entries. Account deletion and broader support procedures are separate from clearing the ledger.

## Maintain price and pack evidence

`public/offers.json` is a manually checked catalogue. The initial records link to the original Shoprite and Checkers Western Cape catalogues, 7–27 December 2026, pages 1 and 7. The app hides expired offers and does not assume the advertised pack is in stock. Check the exact product variant, pack, store coverage, dates and card/multibuy terms before adding anything. Amounts are integer cents; `price` is the full group price for `count` packs. Use no guessed baseline or generic images. Keep a direct retailer/brand pack link where exact match is confirmed. Only bundle product photos with permission or a compatible licence.

The grocery watchlist matches saved categories and exact named packs, not an inferred family profile. Matches update when the app opens or refreshes. There is no background push messaging or retailer API integration yet, so nominate someone to keep the catalogue current before giving the link to families.
