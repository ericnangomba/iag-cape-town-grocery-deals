# PRODUCT_SPEC — IAG Cape Town Grocery Deals & Discounts (working name)

**Version:** 2026-12-21 (MVP strategy spec)  
**Author:** Ultimate Strategist  
**Status:** Proposal for Eric's decision. No code built. No scraping/publishing without Eric approval.  
**Scope:** Cape Town, South Africa. Prices in ZAR. Everyday household groceries.

## 1. Problem

Cape Town shoppers spend money and time checking weekly specials across many supermarket chains. The same staple (maize meal, rice, washing powder) can be much cheaper at one shop this week, but the deals are scattered across leaflets, apps, and websites, and some prices only apply with a rewards card. People miss savings because comparing is effort.

**Job to do:** show, on one screen, where common household items are on special right now in Cape Town and how much a person actually saves.

## 2. Target user

- **Primary:** Cape Town household shopper (budget-aware, buys staples regularly). Checks deals on a phone before shopping.
- **Secondary:** person planning one weekly shop and wanting to know which chain gives the biggest saving for their basket.
- **Out of scope user:** retailer staff, price-admin teams, delivery/logistics operators.

## 3. Non-goals (v1 cuts)

- No checkout, ordering, delivery, or stock reservation.
- No account linking, card-number entry, or loyalty login. We only *label* whether a deal needs a rewards/loyalty card.
- No personal price profiles, coupons wallet, or payment.
- No "exact basket across all stores" guarantee when data is missing; show coverage honestly (e.g. "3 of 8 items found at this shop").
- No WhatsApp group posting and no church-website embed in v1 (design hooks only; see §10).
- No generic CRUD admin pages, no 3-card KPI dashboard. The product is the deal feed + comparison workspace.
- No production deploy, no GitHub push, no live messaging without Eric approval.

## 4. "Live" (realistic definition)

**Proposal (marking assumption until Research/Integrator confirm source limits):** "Live" means *regularly refreshed from source, with a visible timestamp* — not second-by-second trading data.

| Tier | Meaning | Target cadence | UI label |
|---|---|---|---|
| Fresh | Checked successfully within the last refresh window | Every 6 hours for web/catalog sources; daily for weekly leaflet sources | `Updated 2h ago` |
| Stale | Last check older than 2x cadence, or source changed | Auto-retry next run | `Last checked 1d ago` (amber) |
| Expired | Promo end date passed | Hidden from default feed, kept for audit | not shown |
| Unverified | Scrape/parse failed or source unclear | Never shown as a price claim | `Could not confirm` |

- Every deal shows `Source` and `Last checked` time (SA local time, `21 Dec 2026 09:00 SAST`).
- Refresh cadence is per source, not global; a fast source must not make a slow leaflet look "live".
- **Dependency (Research):** confirm which retailers publish machine-readable prices/leaflets, update frequency, and terms/robots. **Dependency (Integrator):** confirm feasible refresh jobs, caching, and legal-safe fetching method.

## 5. Deal data model (v1) + User tracking tables

Each record is one observed offer (one product at one retailer under one promo condition).

**Core deals table (`deals`):**

| Field | Type | Example | Notes |
|---|---|---|---|
| `deal_id` | string | `pnp-maize-ace-2_5kg-2026w51` | stable key for dedupe |
| `owner_id` | UUID (FK to users.id) | system-generated | tenant isolation |
| `retailer` | enum | Pick n Pay | Pick n Pay, Shoprite, Checkers, Makro, Woolworths, Spar, OK Foods, Food Lover's Market, Jumbo (confirm) |
| `store_scope` | text | Cape Town / national | CT-specific when known; else national promo marked `Availability may vary by store` |
| `product_name` | text | Ace Super Maize Meal | plain name |
| `brand` | text | Ace | optional |
| `category` | enum | Maize meal | see §6 |
| `size` | text | 2.5 kg | normalise units for comparison |
| `normal_price_zar` | number | 49.99 | required when known |
| `deal_price_zar` | number | 39.99 | required |
| `saving_zar` | number | 10.00 | `max(0, normal - deal)` |
| `saving_pct` | number | 20.0 | `saving / normal * 100`, 1 decimal |
| `promo_type` | enum | rewards / general / multibuy | `multibuy` shows rule (e.g. "2 for R50") |
| `rewards_program` | text | Smart Shopper | required when rewards-only |
| `promo_code` | text | — | only if source shows one; else empty |
| `valid_from` | date | 2026-12-16 | optional |
| `valid_to` | date | 2026-12-24 | optional |
| `source_url` | URL | https://… | evidence link |
| `source_type` | enum | leaflet / product page / api / manual-check | |
| `last_checked_at` | datetime | 2026-12-21T07:00:00+02:00 | required |
| `confidence` | enum | confirmed / estimated / unverified | unverified never displayed as confirmed price |

**User profile tables (`user_profiles`, `savings_history`, etc.) — planned for Neon Postgres in the real-data/auth step; M1 preview uses local sample state only:**

| Table | Fields | Purpose |
|---|---|---|
| `user_profiles` | `id`, `owner_id`, `usual_categories`, `monthly_budget_zar`, `tracking_start_date`, `preferred_retailers` | Saved account preferences, budgets, usual categories, retailer choices |
| `savings_history` | `id`, `owner_id`, `deal_id`, `date`, `basket_zar`, `deal_price_zar`, `saving_zar`, `saving_pct`, `category_coverage`, `notes` | Persistent savings tracking per owner, monthly budgets, history |
| `users` | `id`, `email`, `password_hash`, `email_verified_at`, `mfa_secret`, `mfa_verified_at` | Auth system (reused from TideBook) |
| `sessions` | `id`, `user_id`, `expires_at` | Auth sessions (reused from TideBook) |
| `recovery_codes` | `id`, `owner_id`, `code_hash`, `used_at` | MFA recovery codes (reused from TideBook) |
| `audit_logs` | `id`, `owner_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `ip`, `created_at`, `prev_hash`, `row_hash` | Immutable security trail (reused from TideBook) |

**Data rules:** no invented prices. If normal price missing, show deal price but mark saving as `unknown` (not 0%). If size differs, compare only within same category/size band and label the difference.

## 6. Default categories / item mapping (no filter needed)

Default feed opens on "Household staples" showing all categories below, newest/best savings first. No filter required; filters are optional later, not v1 UI.

| Category (UI label) | Includes / equivalents |
|---|---|
| Maize meal | super maize meal, pap meal |
| Rice | white rice, long grain/parboiled (label type) |
| Sugar | white/brown sugar |
| Margarine | brick/tub margarine, fat spread |
| Washing powder | laundry powder/auto washing powder (label size) |
| Cleaning products | dishwashing liquid, all-purpose cleaner, bleach |
| Soft drinks | fizzy drinks, 2L/1.5L bottles/cans (label pack) |
| Dairy products | milk, amasi, yoghurt, cheese (sub-type labelled) |
| Instant coffee | instant coffee jars/pouches |
| Coffee creamers | creamer powder/liquid |
| Meat | chicken portions, beef mince, wors/sausage (sub-type labelled) |
| Veggies | potatoes, onions, tomatoes, cabbage, carrots, mixed veg (sub-type labelled) |

**Assumption:** "common household items" means a representative staple per category, not every SKU. Research must map real SKUs/sizes per retailer.

## 7. Signature Interaction — "Savings Ticker + Basket Compare"

**One-line value:** scan live deals on the left, tap to drop them into a basket on the right, and instantly see which shop saves you the most in ZAR.

### Layout (desktop; mobile stacks)
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ IAG Cape Town Grocery Deals & Discounts  ·  12 deals checked today 09:00 SAST  ·  ZAR        │  <- single-line command header (no KPI cards)
├──────────────────────────────────────┬───────────────────────────────────────┤
│ DEAL STREAM (default: all staples)   │ MY BASKET / SAVE CALCULATOR           │
│ [Maize meal] Ace 2.5kg  PnP          │  Maize meal  Ace 2.5kg     PnP  R10   │
│  R49.99  → R39.99  SAVE R10 (20%)    │  Rice 2kg   Tastic  Checkers R18      │
│  Smart Shopper  · updated 2h ago     │  ...                                  │
│  [Add to basket]                     │  ─────────────────────────────        │
│                                      │  Total saving: R86.00 (18%)           │
│ [Washing powder] OMO 2kg  Checkers   │  Coverage: 6/8 categories             │
│  R89.99 → R69.99  SAVE R20 (22%)     │  Best shop for this basket:           │
│  General sale · updated 2h ago       │  1. Checkers  save R52 (covers 4)     │
│                                      │  2. Pick n Pay save R34 (covers 2)    │
│  (stream continues; no filter)       │  [Clear]  [Copy summary]              │
└──────────────────────────────────────┴───────────────────────────────────────┘
```

### States / behaviour
- **Default:** stream shows all mapped categories (no filter). Each card shows product, shop, original, sale, saving ZAR + %, rewards/general label, promo code (if any), source/update time.
- **Add to basket:** tap a deal to pin it. Calculator recalculates total saving and per-shop ranking.
- **Compare:** toggle "Compare this item" on a category to see same-category offers side by side (inline, not a new page).
- **Missing data:** grey row "No confirmed deal found" with last checked time; never fake a price.
- **Rewards:** badge `Rewards card` + program name; general sale badge `No card needed`.

## 8. Ranking and savings formula

All money in ZAR. Show the formula in a small "How this is calculated" disclosure (plain language).

- **Item saving:** `saving_zar = max(0, normal_price_zar - deal_price_zar)`; `saving_pct = (saving_zar / normal_price_zar) * 100`.
- **Unknown normal price:** do not compute saving; show `Deal price R39.99 (normal price not confirmed)`.
- **Basket total:** for each basket line use the pinned deal; `total_normal = sum(normal)`, `total_deal = sum(deal)`, `total_saving = total_normal - total_deal`, `total_pct = total_saving / total_normal * 100`.
- **Shop rank (for current basket/categories):** rank retailers by 1) `basket_saving_zar` desc, 2) `basket_saving_pct` desc, 3) `items_covered` desc, 4) freshness (most recently checked) desc. Show coverage count.
- **"More discount and saving" (headline):** display top shop as `Best for this basket: Checkers — save R52 on 4 items` with the exact basis. No vague "best" without numbers.
- **Size guard:** do not rank a tiny pack against a bulk pack as the same item; label size difference.

## 9. Comparison / calculator UX (opinionated)

- One workspace, no page hops. Stream left, basket/calculator right (mobile: stream then sticky basket summary).
- No filter required to see value; optional category jump links are acceptable later, not required for v1.
- Every number shows its basis (normal price, deal price, date checked). A saving claim with no normal price is blocked.
- Copy summary produces plain text: "IAG Cape Town Grocery Deals & Discounts (21 Dec 2026): best for my basket Checkers R52 saving (4/8 items)…" (for user to paste; no auto-post).

## 10. Out of scope for v1 (design hooks only)

- WhatsApp group posting: design a "Copy summary" text output and a clean share payload shape; no auto-posting, no WhatsApp integration.
- Church website embed/widget: design a read-only embed card (top 5 deals / basket summary) with a stable data contract; no embed shipped in v1.
- Price history charts, alerts, user accounts, store-level stock, map routing, delivery. Real app accounts with Neon-persisted budgets, usual groceries and savings history are planned for the next step, not M1.
- Jumbo/OK Foods inclusion depends on Cape Town presence and source availability (Research dependency).

## 11. Milestone plan (preview is a must)

| Milestone | Outcome | Review / gate |
|---|---|---|
| M0 - Evidence (Research/Integrator) | Source list per retailer, refresh feasibility, ToS/robots notes, Cape Town presence (Jumbo/OK Foods), sample data for 12 categories | Eric sees source table before build |
| M1 - Reviewable preview (MUST) | Static/seeded preview with real-looking sample deals labelled `Sample data`, full Savings Ticker + Basket Compare, calculator/ranking working on sample data, mobile layout | **Eric reviews preview before sign-off** |
| M2 - Data pipeline | Approved sources ingested, refresh schedule, timestamps/confidence rules, dedupe | internal demo with real checked sources |
| M3 - Hardening | Error states, stale-data handling, accessibility, performance, legal/source notes | **Gate 4: security/quality review, fixes, retest** |
| M4 - Release decision | Only after Gate 4 pass | **Eric approves deploy/publish** |

## 12. Dependencies / risks (flagged)

- **Research (blocking for real data):** confirm Cape Town presence/brand for Jumbo and OK Foods; find official/public deal sources per retailer; confirm rewards-card price visibility; capture ToS/robots and update cadence; provide sample evidence URLs.
- **Integrator (blocking for "live"):** confirm legal-safe fetch method, refresh scheduler, storage, and what "6-hour refresh" costs/runs on.
- **Data risk:** normal prices may be missing; multibuy deals (2 for R50) need clear unit math; sizes differ across shops.
- **Trust risk:** a wrong price damages trust. Rule: no unverified price shown as confirmed.
- **Scope risk:** 9 retailers x 12 categories can explode; M1 uses a small seeded set (3 retailers x 12 categories) to prove UX.

## 13. Decisions needed from Eric

1. Confirm working name "IAG Cape Town Grocery Deals & Discounts" (or rename).
2. Confirm retailer list and whether Jumbo/OK Foods are in/out for Cape Town.
3. Confirm "live" = refreshed with timestamps (proposed) rather than real-time.
4. Confirm M1 preview uses labelled sample data before real-source ingestion.