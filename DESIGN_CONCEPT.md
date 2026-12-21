# IAG Cape Town Grocery Deals & Discounts — Visual concept direction (working)

Version: 2026-12-21 (updated). Owner: Design & UX Director. Status: **concept direction, not final spec**. Data fields and "live" definition are provisional until Research/Strategist confirms source realities (legal source/feed/catalogue cadence, rewards rules, promo-code availability, Cape Town store coverage).

## 1. Product feeling

Trustworthy Cape Town household savings tool: a clean "savings board" for real grocery decisions. It should feel like a smart local friend laid the week's deals on a table, showed the product photo, showed the shop, and circled what you actually save. Calm, quick, local, honest. Not a coupon casino, not a cluttered ad wall, not a generic startup dashboard.

**Name direction (optional, working labels only; not checked for trademark/domain):** PantryPrice / TillSlip / SaveList / BasketWatch. Use **IAG Cape Town Grocery Deals & Discounts** as the working label until a final name is checked.

## 2. Inspiration note (PriceView reference, not a clone)

Eric liked PriceView's clear comparison style: product images, shop logos, visible "Save R…" value, and simple compare cards. Keep those *principles*, but make the UI 10x better and one-of-a-kind:

| PriceView cue (observed) | Our 10x upgrade |
|---|---|
| Product image + store logo + price | Same clarity, but **savings-first**: every card shows was/now, Save R and %, and the cheapest option is visually obvious. |
| Generic comparison feed | **Cape Town household default feed** (maize meal, rice, sugar, etc.) loads first — no filter needed. |
| Price comparison only | Add **deal type** (Rewards card vs General sale), **promo code** when available, **source + last checked** on every deal. |
| "Cheapest store" chart | **Shop savings rank** for the actual household basket/view, with method shown (total/avg saving, coverage, freshness). |
| Ad/promo clutter | No ad cards in the deal feed. Calm, focused, trustworthy layout. |
| Store-agnostic national feel | **Cape Town scope** is explicit; store/area context shown when known. |
| Savings shown ad hoc | **My basket calculator** totals normal price, deal price, and "You save R… (%)" line by line. |

Never copy PriceView's layout, colours, fonts, name, or assets. No copied retailer logos unless brand-use permission is confirmed; use clean retailer badges/approved marks as a fallback.

## 3. Visual direction: "Savings Board / Paper Ledger"

| Decision | Direction | Why |
|---|---|---|
| Tone | Editorial, warm, practical, modern SA | Savings need trust and fast scanning. |
| Canvas | Warm paper `#FAF7F1` with white cards `#FFFDF9` | Household/paper feel; avoids cold SaaS grey. |
| Ink | Deep bottle ink `#1E2B24` / muted `#5C655F` | Readable, grounded. |
| Primary accent | Bottle green `#1F5C45` | "Saving/money kept" signal. |
| Markdown accent | Tomato `#C94A2C` (sparingly) | Was-price / markdown only. |
| Reward accent | Brass `#A06A1C` | Loyalty-card deals; distinct from general sale. |
| Lines | Hairline `#DDD6C8`, no drop shadows | Ledger precision; bans template shadow cards. |
| Shape | 4px cards/inputs, 999px chips | Friendly but tool-like. |
| Imagery | Real product photos (from source) on clean white tiles; shop identity badge | Fast recognition like PriceView, but cleaner and more consistent. |
| Layout | Image-led deal cards + comparison table + sticky basket summary | Comparison is the product. |

**Banned:** purple/blue gradients, generic hero stock photo, rounded pastel SaaS cards, dark-mode default, Inter/Roboto, coupon confetti, fake "LIVE" blinking, ad placeholders inside results, copied retailer/competitor styling, icon packs/emoji as UI icons.

## 4. Typography and tokens (draft)

Fonts (no Inter/Roboto): **Instrument Serif** for headings (trust/editorial), **DM Sans** for UI/body (clear at small sizes), **IBM Plex Mono** for prices, percentages, dates/times, counts (`tabular-nums`).

```css
:root {
  --gd-paper:#FAF7F1; --gd-card:#FFFDF9; --gd-ink:#1E2B24; --gd-muted:#5C655F;
  --gd-line:#DDD6C8; --gd-line-strong:#C9C0AE;
  --gd-save:#1F5C45; --gd-markdown:#C94A2C; --gd-reward:#A06A1C; --gd-general:#2F6B57;
  --gd-focus:#1F5C45;
  --gd-font-heading:"Instrument Serif", Georgia, serif;
  --gd-font-ui:"DM Sans", system-ui, -apple-system, sans-serif;
  --gd-font-mono:"IBM Plex Mono", ui-monospace, monospace;
  --gd-text-hero:clamp(2rem,5vw,3.5rem); --gd-text-h1:2rem; --gd-text-h2:1.5rem;
  --gd-text-h3:1.125rem; --gd-text-body:0.9375rem; --gd-text-small:0.8125rem; --gd-text-mono:0.875rem;
  --gd-radius:4px; --gd-radius-chip:999px; --gd-border:1px solid var(--gd-line); --gd-shadow:none;
}
```

Rules: token-only colour. ZAR as `R 39.99` (mono). Percent as `Save 25%`. Unknown values show `Not listed` / `Not confirmed`, never guessed.

## 5. Default feed and information hierarchy (provisional)

**Default view = no filter required.** On load: common household deals across covered Cape Town retailers, sorted by biggest saving first (toggle: biggest saving / lowest price / newest check). Cape Town scope shown plainly.

**Deal card fields (confirm with Research/Strategist):**
- Product photo (clean tile) + product name + pack size.
- Retailer badge/logo (approved mark or clean fallback badge).
- Was price (mono, struck only when clearly a markdown) and Now price (prominent mono).
- You save: `R X.XX` and `Y%` (computed; basis visible).
- Deal type chip: `General sale` or `Rewards card needed` (icon + text, never colour only). Reward program name when known.
- Promo code when available (hidden when absent).
- Source + last checked: `Source: retailer page · Checked 10:15` (mono). Fresh/stale/expired state visible.
- Action: `Add to basket` / `Compare`.

**Default staple categories:** Maize meal, Rice, Sugar, Margarine, Washing powder, Cleaning, Soft drinks, Dairy, Instant coffee, Coffee creamers, Meat, Veggies. "All deals" is default.

**Savings calculator:** "My basket" panel/drawer. User adds deals/quantities; it totals normal price, deal price, and `You save R … (…%)`. Local maths, line by line, no sign-in.

## 6. Layout / wireframe concept (with user tracking)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Cape Town Grocery Deals                          Cape Town   Checked 10:15   │
│ Welcome Back, Sarah  ·  Monthly Budget R1,500   [Settings] [Sign out]       │
│ Common household deals. Source shown on every item.                        │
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
│ [Category drawer] [Budget alert]      │  ─────────────────────────────────────── │
│  Budget: R1,500 (62% used this month)  │  Monthly savings tracker              │
│  from 21 Dec to 21 Jan                  │  [Dec R240]  [Jan R0]  [Feb R0]      │
└──────────────────────────────────────┴───────────────────────────────────────┘
Mobile: stacked image cards; rank as horizontal list; basket as bottom drawer.
```

```mermaid
flowchart LR
    A[Open app] --> B[Default staple deals]
    B --> C[See photo + shop + was/now + save]
    C --> D[Add to basket]
    D --> E[Basket total: pay/save R and %]
    B --> F[Compare same item across shops]
    B --> G[Shop rank by saving]
```

## 7. Component / icon direction

Components: `DealCard` (image-led), `SavingsHero` (context, not KPI spam), `CategoryStrip`, `RetailerBadge`, `DealTypeChip`, `PromoCodeTag`, `BasketDrawer`, `ShopRankList`, `RefreshStamp`, `SourceNote`, `ComparePanel`.

Icons: custom inline SVG only (16/20/24px, 1.5px stroke, `currentColor`/tokens). Category icons (maize, rice, sugar, margarine, detergent, spray, bottle/can, milk, coffee jar, creamer, meat, veg) + state icons (reward card, tag, clock, plus, arrow-down saving). No Lucide/Font Awesome/Material/Noun Project/icon fonts/emoji.

## 8. Trust, states, and accessibility

- Show source and last-checked time on every deal; never claim "live" without a timestamp/cadence.
- Unknown fields hidden, not guessed. Reward/promo availability marked "Not confirmed" when unclear.
- States: skeleton cards (same layout), empty, plain error+retry, stale (show last data + stale label).
- Accessibility: AA contrast, visible focus `2px solid var(--gd-save)`, semantic table/cards, no colour-only meaning.
- Motion: 120-180ms; respect `prefers-reduced-motion`.

## 9. Data/tech realities to confirm (for Research/Strategist/Integrator)

- Legal source per retailer (official feed/API/catalogue/manual capture) and Cape Town store context.
- Reward-card vs general sale field availability.
- Promo-code availability.
- Refresh cadence we can defend.
- PriceView/aggregator terms if considered: third-party, not retailer-authorised primary source; confirm terms before use.
- Retailer logo/brand mark usage rules.

## 10. Veto checklist

- [ ] No template/coupon-clone; no ad clutter; no purple/blue gradient; no shadow-card SaaS grid.
- [ ] No Inter/Roboto; Instrument Serif + DM Sans + IBM Plex Mono by role.
- [ ] Tokens only (`--gd-*`); no raw hex in components.
- [ ] Product image + retailer identity + was/now + Save R/% visible on deal cards.
- [ ] Default feed shows common household staples with no filter.
- [ ] Every deal shows source + last checked; unknown fields hidden (not invented).
- [ ] Rewards-card vs general sale explicit (icon + text + chip); promo code shown only when real.
- [ ] Savings calculator maths visible line by line.
- [ ] Custom inline SVG icons only; no packs/fonts/emoji.
- [ ] Loading/empty/error/stale states present; "live" claim matches real cadence.
- [ ] Cape Town scope and ZAR are clear.
