# Automatic catalogue refresh

## Ownership and schedule

Netlify Scheduled Functions run `catalogue-refresh` at 05:10, 11:10,
17:10 and 23:10 Africa/Johannesburg time (UTC+02). No ChatGPT session,
GitHub schedule, user device, or login is needed. The job maintains one
atomic, conditional latest snapshot per retailer in the dedicated Netlify
Blobs store `iag-catalogue-v1`. No account/budget database is accessed.
The site's existing `/offers.json` is routed to the public read-only
catalogue function; the checked-in verified dated edition (including five independently checked Makro offers) is a safe fallback.
Expired offers are excluded using SAST. Deploy previews never write or read
the production Blob store.

Autonomous discovery checks the six official catalogue index URLs, respecting
robots, redirects, access denial, request deadlines and bounded responses.
A blocked or unknown source is not bypassed and is recorded for review.
The public page retains all six official catalogue links even when no offer
has been confirmed. Expand **Automatic catalogue checks** to see actual
check times, number of current offers and source states. Review candidate
links and exception detail in the Netlify project's Data & Storage > Blobs
(`iag-catalogue-v1`) or scheduled function logs. No private household data is
included.

## Price publishing policy

- The Makro More4Less adapter reads the first-party digital PDF. It supports
  five visually reviewed exact product cells, verifies the cover and last-page
  dates, exact product/pack/position, multi-buy price and unit arithmetic,
  recognised disclaimer hash, and existing strict source/domain validator.
  It rejects unknown layouts, extra text or instructions, expired periods and
  changed terms. Printed prices are not live till prices and branch stock
  may vary. Discovery can consider a later official More4Less PDF in the
  recognised format; it does not pretend to parse all future leaflets.
- Shoprite, Checkers, SPAR, Boxer and Pick n Pay currently have discovery
  and expiry checks only until an authorised exact price source is available.
  Image PDFs, JS-only pages, mirrors, and unknown/ambiguous offers are not
  auto-published. Mirror prices do not qualify under the existing source
  validator. No scraping behind login, session or challenge.
- A retailer-approved or licensed provider can be connected using a separate
  exact structured feed for each retailer. No paid API or subscription is
  enabled. See contract below. Only factual advertised offer fields, a
  verified source link and the digest are persisted; no copied leaflet
  images or private content. Before enabling any new automation source,
  confirm permission/terms and region coverage.

## Licensed feed integration contract (disabled by default)

Set only after owner has authorised the provider and checked the data terms:
`IAG_FEED_SHOPRITE_ENABLED=true`, `IAG_FEED_SHOPRITE_URL`,
`IAG_FEED_SHOPRITE_TOKEN`. Replace SHOPRITE with CHECKERS, SPAR, MAKRO,
PICK_N_PAY or BOXER. A GET returns JSON with fields retailer (exact supported
name), region = Western Cape, currency = ZAR, complete = true,
issuedAt (ISO timestamp no older than 48h), offers (at most 60 records per retailer, same offer schema as the
public file, explicit dates and quantities, official retailer-domain source
and applicable store scope). Reject empty, malformed, stale, other region,
unverified source and oversized batches; retain the previously published
dated offers. Do not configure an endpoint without a licensed feed contract;
credentials are never sent to redirects. This is a schema adapter, **not a
claimed connection to a particular commercial provider**.

## Acceptance checks

`npm test` includes strict source, region, price, pack, multibuy, expiry,
and failure-retention regression tests. `npm run build` runs typed production
build. Real public Makro PDF is independently checked for exact cells and
digest during implementation; the PDF is not copied into the repository.
Production acceptance: publish after tests, run the scheduled function once
using Netlify Run now; check its output and the published read-only endpoint
for actual source timestamps and verified prices. Confirm private household
endpoint remains protected. Watch only for exceptions; no manual refresh
required for sources with verified automated import.
