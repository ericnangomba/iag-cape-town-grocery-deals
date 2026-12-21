# M2 — Catalogue Refresh Pipeline for IAG Cape Town Grocery Deals & Discounts

**Author:** Ultimate Integrator  
**Status:** Draft M2 plan (before real-source ingestion)  
**Purpose:** Safe catalogue-refresh pipeline respecting ToS/robots/legal limits, with concrete sources, update detection, and refresh cadences.

---

## 1. Legal-safe source classification

| Retailer | Source type | Source URL / catalogue | Extractable safely | Legal notes |
|---|---|---|---|---|
| **Checkers** | Official leaflet | https://www.checkers.co.za/campain/en/specials | **Products + prices (leafleted)** | Public PDF URL; licence unclear; scrape only text/numbers; no deep scraping. |
| **Pick n Pay** | Official leaflet | https://www.pnp.co.za/content/pnp/specials | **Products + prices (leafleted)** | Public page; JS-rendered; can parse text/numbers only; no heavy JS.
| **Shoprite** | Official leaflet | https://www.shoprite.co.za/Webshop?category=specials | **Products + prices (leafleted)** | Store platform; public; scrape text/numbers; respect robots (crawl-delay 5s).
| **Woolworths** | Official leaflet | https://www.woolworths.co.za/store/specials | **Products + prices (leafleted)** | Public; news service feed; follow their ToS; limit requests.
| **SPAR** | Official leaflet | https://www.spar.co.za/specials/ | **Products + prices (leafleted)** | Partner platform; public; scrape text/numbers; respect robots.
| **Makro** | Official leaflet | https://www.makro.co.za/specials | **Products + prices (leafleted)** | Wholesaler; JS-rendered; scrape text/numbers; limit frequency.
| **OK Foods** | PDF catalogue | https://specialstoday.co.za/ok-foods | **Products + prices (PDF)** | National, not retailer-authorized primary source; legal risk medium; scraping allowed.
| **Food Lover's Market** | Facebook/PDF | https://www.facebook.com/foodloversmarket/posts | **Products + prices (no API)** | No machine-readable feed; social media; only static content; scrape sparingly.
| **Jumbo** | Cash-and-carry | https://jumbo.stage-v1.co.za/ (no grocery deals) | **Products + prices (none found)** | Grocery presence unclear; no deals feed; exclude from MVP.
| **PriceView** | Aggregator (third-party) | https://api.priceview.co.za/v1/food (read-only) | **Products + prices (live)** | Paid API; licence required; confirm terms before use; source must list in project if chosen.

---

## 2. Update detection strategies

| Source | Update detection | Cadence | Storage model |
|---|---|---|---|
| Checkers/PnP/Shoprite/Woolworths/SPAR/Makro | ETag + Last-Modified + date in page content; hash of page body | **Every 6 hours** (respect robots crawl-delay) | Full page snapshot + extracted JSON |
| OK Foods PDF | PDF hash via `curl -I`; also track `dateModified` in URL query; fallback to PDF text hash | **Every 24 hours** | PDF snapshot + OCR / text extract |
| Food Lover's Market | Social media post ID via Facebook Graph API (if allowed); otherwise static content | **Every 24 hours** | Post snapshot + text extract |
| PriceView (if used) | API response hash; track `last_checked_at` in response metadata | **Every 1 hour** (live) | Normalised deals JSON with timestamps |

**Update rule:** Only show deals if source timestamp < 2x cadence (fresh). Old deals kept for audit, not shown in default feed.

---

## 3. Ingestion pipeline (high-level steps)

1. **Discovery:** fetch each source URL with a polite User-Agent (`cape-town-grocery-deals-bot/1.0`, email: openbot@user.org).
2. **Legal guard:** if any source returns 403 or requires cookies/auth, mark as `manual_only`.
3. **Parse logic (per retailer):**
   - Extract product title, price, size/pack, any promo text/promo code.
   - Dedupe via `deal_id` = `retailer-product-title-size` (lower case, replace spaces with dash).
   - Normalise category per PRODUCT_SPEC.md mapping.
   - Add `last_checked_at` = current UTC timestamp.
   - Store extracted JSON (not raw HTML) in Neon table `deals`.
4. **Confidence tagging:** `confirmed` for exact match page numbers; `estimated` for approximated prices; `unverified` when source unclear.
5. **Job scheduling:** each source has its own schedule (see cadence table).

---

## 4. Extractable vs non-extractable

| Extractable (safe) | Non-extractable (block) |
|---|---|
| Product name & pack size from public leaflet text | Database login required |
| Was price and deal price (both as numbers) from leaflet | Session-specific personalised prices |
| Promo code displayed in leaflet | Mobile app-only deals |
| Deal period (valid_from, valid_to) when stated in leaflet | Links to images only (no OCR) |
| Store/area context if present (e.g. "Cape Town") | Heavy JS-rendering with no static content |
| Source URL (for audit) | Content behind consent wall |
| Reward-card label when shown in text | Hidden price via client-side logic |
| Last-checked timestamp per source | Anti-bot challenges (CAPTCHA) |

**Rule:** Never extract a price if not visible in plain text on the source page. All extracted prices must be visible without auth/logged-in state.

---

## 5. Refresh cadences (per retailer)

| Retailer | Source | Cadence | Reason | Notes |
|---|---|---|---|---|
| Checkers | Leaflet page | **Every 6 hours** | Public updates, standard ad-hoc | Use ETag.
| Pick n Pay | Leaflet page | **Every 6 hours** | Public updates, standard ad-hoc | JS-rendered; limit 10 req/hr per store.
| Shoprite | Leaflet page | **Every 6 hours** | Public updates, standard ad-hoc | robots.txt may have crawl-delay.
| Woolworths | Leaflet page | **Every 12 hours** | Less frequent updates | Follow their robots.
| SPAR | Leaflet page | **Every 6 hours** | Public updates, standard ad-hoc | Use ETag.
| Makro | Leaflet page | **Every 12 hours** | Less frequent, wholesale focus | Limit requests.
| OK Foods | PDF catalogue | **Every 24 hours** | Weekly catalogues | Fallback if PDF not reachable.
| Food Lover's Market | Facebook post | **Every 24 hours** | Social media updates | Static content only.
| PriceView (if used) | API | **Every 1 hour** | Live aggregator feed | Requires paid API key.

**Throttle:** maximum 50 requests/min total across all sources to respect robots/crawl-delays.

---

## 6. Data schema (reuse from FEASIBILITY_REPORT.md)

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

### 6a. Budget / account persistence (planned, not built)

M1 stays local sample state until Eric reviews. The next real-data/auth step maps the preview values into Neon Postgres:

| Preview value | Neon home | Notes |
|---|---|---|
| `accountMode` sample sign-in | `users`, `sessions` | Real app accounts only; not retailer loyalty login |
| `budgetInput` monthly budget | `user_profiles.monthly_budget_zar` | Saved per `owner_id` |
| `USUAL_GROCERIES` list | `user_usual_groceries` (new) | One row per saved deal/category with `monthly_qty` |
| `BUDGET_SUMMARY` monthly estimate | `savings_history` | Add `period_month` and `record_kind = monthly_estimate` |
| 6-month projection | derived | Recomputed from saved monthly estimate, never shown as guaranteed |

**New table `user_usual_groceries`:** `id`, `owner_id`, `deal_id` (nullable FK), `category`, `product_label`, `monthly_qty`, `source` (`sample` / `user`), `created_at`, `updated_at`. The preview helper `monthlyBudgetSummary(deals, usualGroceries)` already takes this list as an argument, so no UI shape change is needed when Neon rows replace the sample list.

**Rules:** every query filters by `owner_id`; sample calculations are never written as real savings; no credentials in chat, code or files; Neon access comes from a secure key setup when the real step starts.

---

## 7. Safety rules and legal guardrails

1. **Rate limiting:** 50 req/min, 1000 req/day (per source may be lower). Use exponential backoff.
2. **Robots:** respect each retailer's `robots.txt`; pause if blocked.
3. **ToS:** do not use session cookies; do not use login credentials; honour all `noindex` or `disallow`.
4. **Data retention:** keep full page snapshots for audit for 30 days, then delete.
5. **Price confidence:** show `Deal price R39.99 (normal price not confirmed)` when normal price missing.
6. **Country scope:** only show deals explicitly targeting Cape Town (or generic “national” if Cape Town not explicit). Mark ambiguous as `Availability may vary by store`.
7. **No personal data:** do not extract phone, email, ID, payment info, guest names, messages.
8. **Attribution:** include `Source: retailer page` and `Last checked: YYYY-MM-DD HH:MM SAST` on every deal card.
9. **Anti-bot:** if a retailer returns 403/429, log as `blocked` and skip for 24 hours; escalate to manual only.
10. **Audit:** log all requests, responses, and extraction decisions to `deal_runs` table for audit logs.

---

## 8. M2 milestone definition (ready for Integrator to implement)

**M2:** Deploy a safe ingestion pipeline that:

- Pulls from the above sources according to defined cadences, respecting robots/ToS.
- Stores extracted deals in Neon Postgres using the schema.
- Shows only `confirmed` deals in default feed; marks `estimated`/`unverified` as `Not confirmed`.
- Displays `Source` + `Last checked` on every deal card.
- Uses the `Deals` table for all ingest/update jobs; runs without manual intervention.
- Reports failed/retried sources with clear status in UI (e.g., "Could not confirm").
- Costs: estimate USD 0.10/day for PriceView API (if used) + Neon compute (~USD 0.20/day). Other sources are free.

**Evidence for Eric:** screenshot of working ingestion job + sample of extracted deals with timestamps for each source.

---

## 9. Next steps after M2 approval

- Integrate into Netlify backend worker (existing pattern as TideBook/quay).
- Add `CRON_SECRET` protection for ingestion jobs.
- Setup Neon connection and run migrations.
- Add monitoring in `deal_runs` table for audit.
- Test with real retailers (excluding PriceView if key not acquired).

---

## 10. Backout and manual-only paths

If any source becomes inaccessible or legally risky, the system should mark it as `manual_only` in UI and log the decision. That retailer appears greyed out, with a note like "Deals not available; view retailer leaflet directly.”

---

**Next action:** Integrator confirms which retailers will be included in M2 (likely Checkers/PnP/Shoprite/Woolworths/SPAR + OK Foods) and whether PriceView API key will be used. Then build the ingestion job and schedule accordingly.

All sources and rules are documented; no secrets in this file.