# Feasibility Report — IAG Cape Town Grocery Deals & Discounts (working label)

**Date:** 2026-12-21  
**Author:** Ultimate Integrator  
**Status:** Draft — no code written, no sign-ins, no secrets exposed  
**Confidential:** No keys, tokens, or secrets in this file.

---

## Executive summary

A live Cape Town grocery deal feed is **technically feasible at MVP** using PriceView.co.za as a paid third-party aggregator API covering Checkers, Pick n Pay, Shoprite, SPAR, and Woolworths (all have Cape Town stores). **No retailer offers an official public deals API directly.** OK Foods, Food Lover's Market, and Jumbo have no viable live feed path for MVP (PDF/leaflet-only, JS-rendered catalogues, or no SA grocery presence). A preview must come before any GitHub push or production deploy.

---

## 1. Retailer-by-retailer feasibility matrix

| Retailer | Cape Town presence | Live feed path | ToS/API risk | Confidence | Notes |
|---|---|---|---|---|---|
| **Checkers** | ✅ Yes | PriceView `/food` + `/specials` | Medium (paid aggregator) | High | Official aggregate API |
| **Pick n Pay** | ✅ Yes | PriceView `/food` + `/specials` | Medium (paid aggregator) | High | Official aggregate API |
| **Shoprite** | ✅ Yes | PriceView `/food` + `/specials` | Medium (paid aggregator) | High | Official aggregate API |
| **SPAR** | ✅ Yes | PriceView `/food` + `/specials` | Medium (paid aggregator) | High | Official aggregate API |
| **Woolworths** | ✅ Yes | PriceView `/food` + `/specials` | Medium (paid aggregator) | High | Official aggregate API |
| **Makro** | Unclear (not grocery-focused) | PriceView (not listed in food vertical) | Medium | Low | Not in PriceView grocery list |
| **OK Foods** | ✅ Western Cape | PDF catalogues only (specialstoday.co.za, guzzle.co.za) | High (no API) | Low | Leaflet/PDF, region-specific |
| **Food Lover's Market** | ✅ Yes | Weekly Facebook/PDF specials only | High (no API) | Low | No machine-readable feed found |
| **Jumbo** | ✅ Cape Town (1 store) | None found — Massmart spaza/cash-and-carry | High (no feed) | Very low | Not grocery chain in traditional sense |

**Source:** PriceView OpenAPI spec at https://priceview.co.za/openapi.json (fetched 2026-12-21); retailer websites via web search.

---

## 2. What "live" means realistically

PriceView is a **paid aggregator**, not a direct retailer feed. Realistic refresh:

| Tier | Refresh cadence | Cost basis | Best for |
|---|---|---|---|
| Sandbox (free) | Fixed sample, 100 req/day | R0 | Dev/testing only |
| Live (paid) | Hourly catalog fetch via `/specials` + `/food` | R0.01/product | MVP deal feed |
| Live sync | `/products/{id}/sync` — 15–35s per product | R0.15/lookup | On-demand refresh |

**Recommendation:** hourly cron pulling `/specials?type=food&specials_only=true` per store, capped per-day budget. Cache in Neon for 60 minutes; UI shows "updated at" timestamp, never claims real-time.

**Unknowns:** exact per-store specials count (drives daily cost), whether promotions include loyalty-card-gated vs general sale flag. PriceView `Offer.promo_label`/`promo_type` partially covers this — needs verification against actual responses.

---

## 3. Data storage — Neon Postgres (existing stack)

Reuse existing Neon connection. New tables (logical names):

**Database tables (Neon Postgres)**

**1. `deals` (core product deals)**

| Column | Purpose | Source |
|---|---|---|
| `deal_id` | stable key (retailer-product-title-size) | extracted |
| `owner_id` | tenant isolation (FK to users.id) | system |
| `retailer` | Checkers, Pick n Pay, etc. | static |
| `store_scope` | Cape Town / national | inferred from source URL |
| `product_name` | as in source, normalised | extracted |
| `brand` | optional | extracted |
| `category` | enum per PRODUCT_SPEC.md | extracted + mapping |
| `size` | text | extracted |
| `normal_price_zar` | number | extracted |
| `deal_price_zar` | number | extracted |
| `saving_zar` | derived | calculated |
| `saving_pct` | derived | calculated |
| `promo_type` | rewards / general / multibuy | extracted |
| `rewards_program` | name when rewards-only | extracted |
| `promo_code` | string if present | extracted |
| `valid_from` | date | extracted |
| `valid_to` | date | extracted |
| `source_url` | original source | captured |
| `source_type` | leaflet / pdf / api / manual-check | static mapping |
| `last_checked_at` | timestamp | ingestion time |
| `confidence` | confirmed / estimated / unverified | tagging by rules |

**2. `user_profiles` (saved accounts, budgets, preferences)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `owner_id` | FK to users.id (unique) | tenant isolation |
| `usual_categories` | list of product categories | user selects via UI |
| `monthly_budget_zar` | numeric cap | nullable, default null |
| `tracking_start_date` | date of first tracking | defaults to today |
| `preferred_retailers` | list of retailer slugs | user selects |
| `created_at` | timestamp | auto |
| `updated_at` | timestamp | auto |

**3. `savings_history` (persistent savings tracking per owner)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `owner_id` | FK to users.id (tenant) | indexed |
| `deal_id` | FK to deals.deal_id (nullable) | for non-deal savings entries |
| `date` | tracking date | YYYY-MM-DD |
| `basket_zar` | normal price total | numeric |
| `deal_price_zar` | deal price total | numeric |
| `saving_zar` | calculated | `basket_zar - deal_price_zar` |
| `saving_pct` | calculated percentage | derived |
| `category_coverage` | count of categories | integer |
| `notes` | user-added notes | optional text |
| `created_at` | timestamp | auto |

**4. `users` (auth tables from TideBook pattern, reused)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `email` | unique email address | from auth system |
| `password_hash` | bcrypt hash | from auth.js |
| `email_verified_at` | timestamp | nullable |
| `mfa_secret` | TOTP secret | nullable |
| `mfa_verified_at` | timestamp | nullable |
| `created_at` | timestamp | auto |
| `updated_at` | timestamp | auto |

**5. `sessions` (auth sessions, from TideBook pattern)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `user_id` | FK to users.id | indexed |
| `expires_at` | session expiry | timestamp |
| `created_at` | timestamp | auto |

**6. `recovery_codes` (MFA recovery, from TideBook pattern)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `owner_id` | FK to users.id | indexed |
| `code_hash` | bcrypt hash | from user |
| `used_at` | timestamp | nullable |
| `created_at` | timestamp | auto |

**7. `audit_logs` (immutable security trail, from TideBook pattern)**

| Column | Purpose | Notes |
|---|---|---|
| `id` | PK | auto-generated |
| `owner_id` | FK to users.id | indexed |
| `actor_user_id` | FK to users.id | nullable |
| `action` | text | descriptive |
| `entity_type` | text | deals, profiles, savings, auth |
| `entity_id` | text | target record id |
| `ip` | text | request IP |
| `created_at` | timestamp | auto |
| `prev_hash` | text | hash chain start |
| `row_hash` | text | hash of row content |

**Data integrity rules:**
- `owner_id` enforced on every query (tenant isolation)
- `deals.deal_id` uniqueness per owner (same SKU may appear across owners)
- `savings_history` creates only for authenticated `owner_id`
- No secrets in any table; all secrets from OpenBot Vault only

All prices stored in ZAR. `fetched_at` drives freshness display. No personal data stored.

---

## 4. Recommended architecture (preview)

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   Browser   │─────▶│  Netlify frontend│─────▶│  Next.js API    │
│  (Cape Town)│      │  (static + SSR)  │      │  route handlers │
└─────────────┘      └──────────────────┘      └────────┬────────┘
                                                        │
                            ┌───────────────────────────┼─────────────────────────┐
                            │                           │                         │
                    ┌───────▼───────┐           ┌───────▼───────┐           ┌──────▼──────┐
                    │   Neon Postgres│           │ PriceView API │           │  Worker fn│
                    │  (deals, runs) │           │  (aggregator) │           │(Netlify   │
                    └───────────────┘           └───────────────┘           │  Scheduled│
                                                                            │  Function)│
                                                                            └───────────┘
```

- **Frontend:** Netlify, Next.js App Router (same stack as TideBook/quay)
- **Worker:** Netlify Scheduled Function (`/api/cron/deals`) protected by `CRON_SECRET`
- **DB:** Neon Postgres via Drizzle ORM (existing saved connection)
- **Secrets:** OpenBot Vault (same pattern as TideBook — AUTH_SECRET, ENCRYPTION_KEY, CRON_SECRET, DATABASE_URL)

---

## 5. Anti-bot / ToS risk

**Primary path (PriceView paid API):**
- **Risk:** Low — paid, licensed aggregator with terms of service
- **Mitigation:** Review PriceView developer terms before integrating; use official API key only; respect rate limits (120 req/min live)
- **Cost:** R0.01 per product on food/specials endpoints; budget per day needed

**Fallback path (direct scraping):**
- **Risk:** High — retailer sites (pnp.co.za, shoprite.co.za, etc.) are JS-rendered, anti-bot protected, and scraping likely violates ToS
- **Recommendation:** Do NOT scrape retailer sites directly in MVP

**Catalogue PDFs (OK Foods, Food Lover's):**
- **Risk:** Medium — PDF parsing is fragile, region-specific, no update webhook
- **Recommendation:** Exclude from MVP; revisit in phase 2 if needed

---

## 6. Future integrations (design for, not build now)

| Integration | What's needed | Feasibility |
|---|---|---|
| **WhatsApp group posting** | WhatsApp Business API access + template approval + group admin | Phase 2 — requires Meta business verification |
| **Church website embed/widget** | Public iframe/JS widget + CORS config + no-auth public read endpoint | Phase 2 — simple read-only widget |

Both defer to phase 2 after preview sign-off.

---

## 7. Decisions needed from Eric

1. **PriceView API key** — need `pv_live_...` key (sandbox key also available free). Saved to Vault, never in repo.
2. **Daily budget cap** — R0.01/product on food/specials; set max spend/day.
3. **Refresh cadence** — recommend hourly deal feed; confirm.
4. **MVP retailer scope** — recommend Checkers, Pick n Pay, Shoprite, SPAR, Woolworths only (drop OK Foods, Food Lover's, Jumbo).
5. **Preview approval** — Netlify direct-folder preview (same pattern as TideBook), no GitHub push until approved.
6. **Project repo** — create `cape-town-grocery-deals` GitHub repo when ready (not yet).

---

## 8. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| PriceView pricing changes | Medium | Medium | Monitor billing headers (`X-PriceView-Cost-ZAR`, `X-PriceView-Balance-ZAR`) |
| Retailer removes specials from aggregator | Low | Medium | Fallback message "store data temporarily unavailable" |
| Rate limit exhaustion | Medium | Low | Cache 60 min, batch per-store requests, respect 120 req/min |
| ToS violation from direct scraping | Low | High | Never scrape retailer sites; use PriceView only |

---

## 9. What was verified vs what is unverified

**Verified:**
- PriceView API exists with OpenAPI spec, covers Checkers/Pick n Pay/Shoprite/SPAR/Woolworths grocery
- PriceView has `/food` and `/specials` endpoints returning prices, discounts, promo labels
- PriceView has sandbox (free) and live (metered) tiers
- Jumbo has Cape Town presence (1 store) but no deals feed found
- OK Foods and Food Lover's Market publish weekly specials as PDF/Facebook only

**Unveriﬁed (needs PriceView key or retailer confirmation):**
- Actual per-store specials count and daily cost
- Whether `is_on_sale`/`promo_type` distinguishes loyalty-card vs general sale
- Update frequency of PriceView's underlying retailer feeds
- Exact Cape Town store coverage per retailer via PriceView

---

## 10. Next step

If Eric approves the scope and provides a PriceView API key, I can proceed to Gate 1 pre-flight (GitHub repo, Neon schema, secrets, preview architecture) — same pattern as TideBook/quay.