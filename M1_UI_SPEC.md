# M1 Preview UI Spec — IAG Cape Town Grocery Deals & Discounts (working name)

Version: 2026-12-21. Owner: Design & UX Director. For: FullStack Lead.
Status: **M1 preview spec (build-ready).** Uses labelled sample data only. No live retailer API/scrape wiring in M1; the UI must make refresh/source state real and honest.

Reads with this spec: `DESIGN_CONCEPT.md` (visual direction), `PRODUCT_SPEC.md` (data/ranking rules), `FEASIBILITY_REPORT.md` (source reality). Where research is unknown, the UI hides the field or shows `Not confirmed` (never guesses).

## 1. M1 goal and non-negotiables

- **Goal:** a reviewable preview Eric can feel/test on desktop and mobile before sign-off.
- **One-of-a-kind:** "Paper Ledger / Price Board" editorial data look. Not a coupon site, not a generic SaaS dashboard, not PriceView.
- **Reference (Eric, 2026-12-21):** https://www.pricecheck.co.za/ and its catalogues section are reference only, do not copy. Cues to beat: catalogue-driven deals, clear product image + shop + price comparison, unit/value thinking, simple scan/compare flow. TideBook/IAG Cape Town Grocery Deals & Discounts must stay distinct: Cape Town household-staples first (default feed), was/now + Save R/%, reward-card vs general sale, promo code when available, source + last checked, basket savings calculator, custom Savings Board look. No copied layout/assets.
- **Cape Town scope:** visible in header and footer: `Cape Town household deals`.
- **ZAR only:** `R 39.99` (space, 2 decimals), mono.
- **"Live" (honest):** regularly refreshed feed with visible `Source` and `Last checked` timestamp and state (`Fresh` / `Stale` / `Could not confirm`). M1 shows sample refresh state; no fake real-time blink.
- **Default load:** 12 household staple deals visible with no filter.
- **No:** GitHub push, production deploy, WhatsApp posting, real retailer logo copying, invented prices, or unverified "live" claims.

## 2. Tokens (use `--gd-*` only; no raw hex in components)

**R1 revision (2026-12-21, Eric feedback):** modern web font only (no serif). More life/depth. Use `app-tokens.css` in this folder as the drop-in token source (or copy into `app/tokens.css`).

```css
:root {
  /* Canvas / ink */
  --gd-paper: #F7F4EE;
  --gd-paper-warm: #F2EDE3;
  --gd-card: #FFFDF9;
  --gd-card-alt: #FBF8F2;
  --gd-ink: #18231D;
  --gd-muted: #5B655E;
  --gd-line: #D9D2C4;
  --gd-line-strong: #BFB6A3;
  /* Meaning */
  --gd-save: #1E6A4A;          /* saving / positive */
  --gd-save-bg: #EAF3EE;
  --gd-save-ink: #155239;
  --gd-markdown: #C84B2F;      /* was-price / cut marker */
  --gd-markdown-bg: #FBEFEC;
  --gd-reward: #A46210;        /* rewards/loyalty required */
  --gd-reward-bg: #FBF3E3;
  --gd-general: #2D6A55;       /* general sale */
  --gd-general-bg: #EEF5F2;
  --gd-stale: #A46210;
  --gd-danger: #B83D2A;
  --gd-focus: #1E6A4A;
  /* Type (modern web sans only) */
  --gd-font-ui: "DM Sans", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --gd-font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  /* Scale */
  --gd-text-hero: clamp(2rem, 4.8vw, 3.5rem); /* 32-56 */
  --gd-text-h1: clamp(1.75rem, 3vw, 2.5rem);  /* 28-40 */
  --gd-text-h2: 1.5rem;  /* 24 */
  --gd-text-h3: 1.125rem;/* 18 */
  --gd-text-body: 0.9375rem; /* 15 */
  --gd-text-small: 0.8125rem;/* 13 */
  --gd-text-mono: 0.875rem;  /* 14 */
  --gd-leading-tight: 1.1;
  --gd-leading-body: 1.5;
  /* Space / shape */
  --gd-space-1: 4px; --gd-space-2: 8px; --gd-space-3: 12px; --gd-space-4: 16px;
  --gd-space-5: 20px; --gd-space-6: 24px; --gd-space-8: 32px; --gd-space-10: 40px; --gd-space-12: 48px;
  --gd-radius: 4px;
  --gd-radius-card: 10px;
  --gd-radius-img: 8px;
  --gd-radius-chip: 999px;
  --gd-border: 1px solid var(--gd-line);
  --gd-shadow: 0 1px 2px rgba(24,35,29,0.04), 0 8px 24px rgba(24,35,29,0.06);
  --gd-shadow-lift: 0 2px 4px rgba(24,35,29,0.05), 0 14px 32px rgba(24,35,29,0.10);
  --gd-max: 1320px;
  /* Motion */
  --gd-ease: cubic-bezier(0.2, 0.7, 0.2, 1);
  --gd-fast: 120ms;
  --gd-base: 180ms;
}
@media (prefers-reduced-motion: reduce) {
  :root { --gd-fast: 0ms; --gd-base: 0ms; }
}
```

Typography rules:
- All headings/UI/body: DM Sans (modern web sans, 400-700). Hero weight 700, tracking -0.02em.
- Prices, %, dates/times, counts, totals, rank: IBM Plex Mono, `font-variant-numeric: tabular-nums lining-nums`.
- No serif display font. No decorative script. Keep it modern and clean.

## 3. Layout (desktop first, mobile stacks)

Max width 1280px, page padding 24px (16px mobile). Background paper.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ IAG Cape Town Grocery Deals & Discounts                          Cape Town  Last checked 09:00│
│ The real saving, on one table.                   [Refresh check] [Basket 0]  │
│ Common household deals · Sample data preview     SAST 21 Dec 2026            │
├──────────────────────────────────────────────────────────────────────────────┤
│ BASKET SAVING (summary line, not KPI cards)                    Sort: Saving ▾ │
│ Save R 0.00 (0%) on 0 items · Best shop: — · Coverage 0/12                  │
│ [All staples] Maize meal Rice Sugar Margarine Washing Cleaning Drinks ...   │
├──────────────────────────────────────────────┬───────────────────────────────┤
│ DEALS (default 12, no filter)                │ MY BASKET / SAVE CALCULATOR   │
│ ┌──────────────────────────────────────────┐ │ Add deals to see your saving. │
│ │ [photo]  White Star Super Maize 2.5kg    │ │                               │
│ │          Pick n Pay  [PnP mark]           │ │ Maize meal  White Star 2.5kg  │
│ │          R 39.99  R 29.99  Save R 10.00  │ │ Pick n Pay        R 10.00     │
│ │          [was]    [now]    25% [add +]   │ │                               │
│ │          [General sale] [Fresh]           │ │ Normal total      R 39.99     │
│ │          Source: pnp.co.za leaflet        │ │ Deal total        R 29.99     │
│ │          Last checked 09:00 SAST          │ │ You save          R 10.00     │
│ └──────────────────────────────────────────┘ │                   25%         │
│ ... 11 more deal cards ...                   │ Coverage 1/12 categories      │
│                                              │                               │
│ SHOP SAVINGS RANK (this view)                │ Best shop for this basket     │
│ Ranked by total basket saving, then %,       │ 1. Checkers  R 52.00  4 items │
│ then items covered, then freshness.          │ 2. Pick n Pay R 34.00 2 items │
│ 1. Checkers  R 86.00  avg 22%  4 items       │ Method shown below list.      │
│ 2. Pick n Pay R 42.40 avg 18%  2 items       │ [Clear basket] [Copy summary] │
└──────────────────────────────────────────────┴───────────────────────────────┘
```

Responsive behaviour:
- Desktop (>= 1024px): two columns 68/32 (deals left, basket/rank right sticky).
- Tablet: one column, basket summary bar sticks below header; basket drawer opens on tap.
- Mobile (< 720px): stacked deal cards, full-width; rank below deals; basket as bottom drawer with total bar (`You save R 0.00`).
- No horizontal scroll for the page. Deal content wraps; prices stay mono and unbroken.

## 4. Components (M1)

### HeaderBar
- Left: `IAG Cape Town Grocery Deals & Discounts` (DM Sans 700, h1) + "The real saving, on one table." (DM Sans 500, muted).
- Right: scope chip `Cape Town`, `Last checked 09:00 SAST 21 Dec 2026` (mono), state chip (`Fresh`/`Stale`), `Refresh check` button (secondary), `My basket (n)` button (primary).
- Primary button: `background: var(--gd-save); color: #FFFDF9;` 44px height, 8px radius, subtle shadow, no gradient.
- Include visible `Sample data preview` note (small, muted) for M1.
- R1: place on a warm top band (`--gd-paper-warm`) with subtle texture; add a compact "today in Cape Town" ledger strip (updated time + deal count + sample label).

### SavingsSummary (context line, not KPI cards)
- One line/strip: `Save R 128.40 (18%) on 6 items · Best shop: Checkers · Coverage 6/12 categories`.
- Values mono; labels DM Sans. No boxed KPI grid.

### CategoryStrip
- Horizontal chips: `All staples` (default active) plus the 12 categories.
- Chips are optional jump filters; default state is `All staples` with no filter applied.
- Active chip: ink text + 1px ink border; inactive: muted.

### DealCard (image-led, required)
- Surface: `--gd-card`, `--gd-border`, radius 10px, `--gd-shadow`; hover/focus lift (`--gd-shadow-lift`, translateY -2px, 180ms, reduced-motion safe).
- Layout: top/left real product photo (4:3, min 160px wide desktop / full-width mobile top, radius 8px, object-cover, warm paper fallback). Content below/right.
- Content top row: product name + pack size (DM Sans 700) and retailer badge (custom SVG mark + full name).
- Price row (mono, tabular): `Was R 39.99` (muted, struck only when normal price confirmed)  `Now R 29.99` (ink, 700)  `Save R 10.00` (save pill, green bg) `25%`.
- Action: `Add to basket` / `Added` toggle button (44px tap target).
- Chips row (icon + text + chip, never colour only): deal type = `General sale` or `Rewards card` (with program name when known). Freshness chip: `Fresh` / `Stale` / `Could not confirm`.
- Meta row (small mono/muted): `Source: pnp.co.za` (link when safe URL) `· Last checked 09:00 SAST 21 Dec 2026`.
- Promo code: show `Promo code: SAVE10` row only when present; hidden when absent.
- Missing normal price: show `Now R 39.99` and `Saving: not confirmed` (no fake 0%).
- Missing image: warm paper placeholder with custom category SVG (not a broken-image icon).

### BasketDrawer / MyBasket
- Header: `My basket` + count.
- Line items: category, product, retailer, `Save R x.xx` mono, remove button.
- Totals block (line-by-line maths, visible):
  - `Normal total    R 189.96`
  - `Deal total      R 149.96`
  - `You save        R 40.00`
  - `Saving          21.1%`
  - `Coverage        4/12 categories`
- Formula note (small): `Saving = normal total - deal total. % = saving / normal total.`
- Actions: `Clear basket`, `Copy summary` (copies plain text; no auto-post).
- Empty: `Add deals to see your saving.`

### ShopRankList
- Title: `Shop savings rank (this view)`.
- Method line (always visible): `Ranked by total basket saving, then saving %, then items covered, then last checked.` When basket is empty, rank by visible deal savings in current view and say so.
- Rows: rank, custom retailer mark, retailer name, `R saving` mono, `avg %` mono, `n items`, coverage/freshness note.
- No vague "best" without numbers.

### RetailerBadge / RetailerMark
- Custom inline SVG monogram mark (original, geometric, token-coloured) + retailer name label. Do not copy retailer logos/trademarks. Marks are consistent 28px rounded squares/circles with letter/shape motif: `PnP`, `C`, `S`, `W`, `SPAR` (original geometry), `FLM`, `OK`, `M`.
- Each has a distinctive shop colour (from tokens) and white/ink lettermark; full retailer name shown beside badge.
- `aria-label="Pick n Pay"` on the badge. Recognisable and clean, but original artwork only.

### DealTypeChip
- Two kinds, icon + text + chip:
  - `General sale` — green bg/text, tag icon (custom SVG).
  - `Rewards card` — brass bg/text, card icon (custom SVG). If program name known show `Rewards card · Smart Shopper`; if unknown show `Rewards card · programme not confirmed`.
- Never colour-only.

### FreshnessChip
- `Fresh` (green dot) = checked within refresh window.
- `Stale` (brass dot) = older than 2x cadence / retry pending.
- `Could not confirm` (red dot) = check failed; do not show as confirmed price.
- Always paired with `Last checked ...` timestamp.

## 5. Deal card content spec (every card)

| Field | Display | Rule |
|---|---|---|
| Product photo | left image | Realistic sample image or neutral product photo placeholder; never broken. |
| Product name + size | heading | As listed. |
| Shop | badge + name | Custom mark, no copied logo. |
| Was price | mono muted | Show only when normal price known. |
| Now price | mono prominent | Required. |
| Save R | mono green | `normal-now`; hidden/`not confirmed` when normal unknown. |
| Save % | mono green | one decimal max; hidden when unknown. |
| Deal type | chip | `General sale` or `Rewards card`. |
| Rewards program | chip text | only when known; else `programme not confirmed`. |
| Promo code | small row | only when available. |
| Source | link/text | retailer/source domain or page label. |
| Last checked | mono timestamp | required on every card. |
| Freshness | chip | Fresh/Stale/Could not confirm. |

## 6. Default 12 household staples (M1 sample data, labelled)

Load these 12 on first paint with no filter. All labelled `Sample data preview` at page level. Prices are plausible sample figures for layout/testing; every card shows source as `Sample catalogue` and a last-checked timestamp.

| # | Category | Sample product | Size | Retailer | Was | Now | Save | % | Deal type | Promo code |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Maize meal | White Star Super Maize Meal | 2.5 kg | Pick n Pay | R 39.99 | R 29.99 | R 10.00 | 25.0% | General sale | — |
| 2 | Rice | Tastic Long Grain Parboiled Rice | 2 kg | Checkers | R 54.99 | R 42.99 | R 12.00 | 21.8% | Rewards card | — |
| 3 | Sugar | Selati White Sugar | 2.5 kg | Shoprite | R 64.99 | R 52.99 | R 12.00 | 18.5% | General sale | — |
| 4 | Margarine | Rama Original Fat Spread | 500 g | Woolworths | R 39.99 | R 32.99 | R 7.00 | 17.5% | Rewards card | — |
| 5 | Washing powder | OMO Auto Washing Powder | 2 kg | Checkers | R 89.99 | R 69.99 | R 20.00 | 22.2% | General sale | — |
| 6 | Cleaning products | Handy Andy All Purpose Cleaner | 750 ml | Pick n Pay | R 36.99 | R 27.99 | R 9.00 | 24.3% | Rewards card | — |
| 7 | Soft drinks | Coca-Cola Original | 2 L | SPAR | R 28.99 | R 22.99 | R 6.00 | 20.7% | General sale | — |
| 8 | Dairy products | Clover Full Cream Fresh Milk | 2 L | Checkers | R 36.99 | R 31.99 | R 5.00 | 13.5% | Rewards card | — |
| 9 | Instant coffee | Nescafe Ricoffy | 750 g | Shoprite | R 149.99 | R 119.99 | R 30.00 | 20.0% | General sale | — |
| 10 | Coffee creamers | Cremora Original Coffee Creamer | 750 g | Pick n Pay | R 84.99 | R 64.99 | R 20.00 | 23.5% | Rewards card | — |
| 11 | Meat | Farmer's Choice Chicken Portions | 2 kg | Shoprite | R 119.99 | R 99.99 | R 20.00 | 16.7% | General sale | — |
| 12 | Veggies | Potatoes Pocket | 7 kg | Food Lover's Market | R 89.99 | R 59.99 | R 30.00 | 33.3% | General sale | — |

Notes: rewards program names can be shown as `Programme not confirmed` in M1 unless Research confirms exact names/terms. Promo code column empty in sample (shows the hidden-state rule). Food Lover's included as sample row but real feed is unconfirmed (FEASIBILITY_REPORT) — mark source confidence accordingly if shown.

## 7. Savings calculator (line-by-line maths)

Calculator is local (no sign-in). For each basket line use the pinned deal values.

```text
Normal total    R 189.96   (R 39.99 + R 54.99 + R 94.98)
Deal total      R 149.96   (R 29.99 + R 42.99 + R 76.98)
You save        R 40.00
Saving          21.1%      (R 40.00 / R 189.96)
Coverage        3/12 categories
```

Rules:
- Show the arithmetic basis (line items and/or formula). No black-box total.
- If normal price missing for an item: exclude from % total and label `Saving % excludes 1 item with unconfirmed normal price`.
- `Copy summary` output (plain text): `IAG Cape Town Grocery Deals & Discounts (sample) — 21 Dec 2026 09:00 SAST. Basket: 3 items. Normal R 189.96, deal R 149.96, save R 40.00 (21.1%). Best shop: Checkers R 12.00 (1 item).`

## 8. Shop savings rank (method shown)

Default (basket empty): rank by total saving available in the current visible deal view.
Basket active: rank by basket saving.

Ranking order (display this): 1. total saving ZAR desc, 2. saving % desc, 3. items covered desc, 4. most recently checked.

Show per row: `Rank · Store · Total saving R · Avg saving % · Items covered · Last checked`.
Never show "best" without the number and basis.

## 9. States

| Area | Loading | Empty | Error | Stale |
|---|---|---|---|---|
| Deal feed | Skeleton cards (same photo/text/price layout) | `No deals loaded yet. Refresh to check sources.` | `Could not load deals. Try refresh.` | Cards stay visible; stale chip + `Last checked ...` |
| Deal card | Skeleton | N/A | `Could not confirm this price` row; no price claim | Stale chip |
| Basket | N/A | `Add deals to see your saving.` | N/A | N/A |
| Rank | Skeleton rows | `No ranked shops yet.` | Plain retry | Uses last checked values; shows timestamp |
| Refresh action | Button `Checking...` + subtle spinner | N/A | `Refresh failed. Showing last checked results.` | N/A |

## 10. Iconography (custom SVG only)

Follow `custom-ui-iconography` skill. No Lucide/Font Awesome/Material/Noun Project/icon fonts/emoji.

Required custom marks (inline SVG, 16/20/24px, 1.5px stroke, `currentColor`/tokens):
- Retailer monograms: PnP, C, S, W, SPAR, FLM, OK, M (original letter/geometry marks; not retailer logo artwork).
- Category marks: maize, rice, sugar, margarine, detergent, spray/cleaner, drink bottle, milk, coffee jar, creamer, meat, veg.
- UI/state: add-plus, remove-x, basket, refresh, clock, source/link arrow, general-sale tag, rewards-card, check/fresh dot, warning/stale, info.
- All decorative icons `aria-hidden="true"`; meaningful icons get `title`/`aria-label`.

## 11. PWA (R1, required)

- `manifest.webmanifest`: name "IAG Cape Town Grocery Deals & Discounts", short_name "IAG CT Deals", start_url "/", display "standalone", background_color "#F7F4EE", theme_color "#1E6A4A", categories ["shopping","food"], lang "en-ZA".
- Icons: 192x192 and 512x512 PNG (custom GD ledger mark, paper bg + ink/green mark), plus maskable 512 if easy. Apple touch icon 180.
- `<meta name="theme-color" content="#1E6A4A">`, manifest link, apple-touch-icon link.
- Service worker: cache-first for static app shell/assets (HTML/CSS/JS/icons/fonts/images used by preview). No retailer API scraping, no background sync, no push. Register on load; fail quietly.
- Offline: shell loads and shows last-rendered sample deals.

## 12. Copy rules

- Plain SA English. Short, factual, warm.
- Good: `The real saving, on one table.`, `Save R 10.00`, `Rewards card needed`, `Last checked 09:00 SAST`, `Sample data preview`.
- Banned: hype ("unbeatable", "amazing"), fake urgency, "LIVE" blinking, "best" without numbers, unconfirmed claims.

## 13. Accessibility and quality

- WCAG AA contrast on paper/ink and chips.
- Focus visible: `2px solid var(--gd-focus)` offset 2px.
- Tap targets >= 44px.
- Semantic structure for deals/cards; labels on mobile.
- Prices use `tabular-nums` and do not wrap mid-value.
- Images have product alt text; decorative icons hidden.
- `prefers-reduced-motion` respected.

## 14. FullStack handoff checklist

- [ ] Tokens from `app-tokens.css` imported globally; no raw hex.
- [ ] DM Sans + IBM Plex Mono loaded (modern web fonts) with fallbacks; no serif.
- [ ] Default route renders 12 sample staples with no filter.
- [ ] Every card shows real photo (royalty-free/local), shop mark, was/now, Save R/%, deal type chip, source, last checked, freshness.
- [ ] Rewards-card vs general sale uses icon + text + chip.
- [ ] Promo code row hidden when absent.
- [ ] Basket calculator shows line-by-line maths and copy summary.
- [ ] Shop rank shows method and number basis.
- [ ] Fresh/stale/could-not-confirm states visible.
- [ ] `Sample data preview` label visible.
- [ ] Custom SVG icons only; no icon library/emoji; no copied retailer logos.
- [ ] PWA: manifest, theme color, icons, service worker, installable metadata.
- [ ] Mobile layout stacks; no horizontal page scroll.
- [ ] No GitHub push / production deploy / WhatsApp posting / live scraping.
