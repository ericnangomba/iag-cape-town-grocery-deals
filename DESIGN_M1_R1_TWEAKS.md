# M1 R1 visual tweaks — "make it alive" (Design & UX Director)

Date: 2026-12-21. Applies to FullStack preview build now. This is a quick revision layer over `M1_UI_SPEC.md` (all M1 must-haves remain).

## Direction
Keep Paper Ledger / Savings Board character, but make it feel like a real, premium web product: tactile paper, real grocery photos, strong price hierarchy, confident colour, clear shop identity. 10x clearer than PriceCheck/PriceView, not a copy.

## 1. Typography (modern web font only)
- Use **DM Sans** for everything UI/headings/body (`--gd-font-ui`). No serif/decorative display font.
- Use **IBM Plex Mono** only for prices, %, dates/times, counts, totals, rank (`--gd-font-mono`, tabular-nums).
- Hero/title: DM Sans 700, tight tracking `-0.02em`, size `--gd-text-hero`.
- Section labels: DM Sans 700 small caps-style via letter-spacing 0.04em (not all-caps shouting; use sentence case).

## 2. Visual life (kill the flat look)
- Background: warm paper `--gd-paper` with a very subtle paper/grain texture (CSS gradient/noise pattern, local, no external image). Add a soft warm top band `--gd-paper-warm` behind header.
- Cards: `--gd-card` surface, 10px radius, border `--gd-border`, shadow `--gd-shadow`; hover/focus lift to `--gd-shadow-lift` + 2px translateY(-2px) at 180ms (respect reduced motion).
- Hero: bold left-aligned block. "The real saving, on one table." as hero (DM Sans 700). Right side shows a compact "today in Cape Town" ledger strip (updated time + deal count + sample label). No stock hero photo.
- Deal cards must feel physical: image on top/left, clear price block, savings pill, shop badge, source row.
- Colour: bottle green for savings/primary action, tomato for was-price cut marker, brass for rewards. Use tinted backgrounds (`*-bg`) for chips/pills, not flat loud fills.
- Add gentle motion: card enter/fade 180ms, basket total count bump 120ms, filter chip transition. No blinking "LIVE".

## 3. Product images (real, royalty-free)
- Every deal card needs a real grocery product photo (royalty-free). Prefer stable Unsplash/Pexels source URLs or local downloaded assets in the project (safe licence). No retailer-proprietary packshots scraped from retailer sites.
- Image treatment: 4:3 or 1:1 crop, radius 8px, neutral paper background behind image, subtle border. If image fails, show category SVG + paper placeholder (never broken icon).
- Suggested search terms per category: maize meal bag, rice bag, sugar bag, margarine tub, washing powder box, cleaning spray bottle, soda bottle, milk bottle, instant coffee jar, coffee creamer, chicken pieces, potatoes.

## 4. Shop branding (clear, safe, not copied)
- Do NOT copy/download protected retailer logos. Create custom shop badges (inline SVG) that clearly identify the shop by name/initials and a distinctive colour/shape.
- Badge spec: 28px rounded square/circle, shop colour background, white/ink initials, DM Sans/mono lettermark, `aria-label` with full shop name. Show full shop name next to badge on card.
- Suggested marks (original): Pick n Pay = navy `PnP`; Checkers = green `C`; Shoprite = red `S`; Woolworths = deep charcoal `W`; SPAR = green leaf-dot `SPAR` wordmark-style but original geometry; Food Lover's Market = olive `FLM`.
- Keep badges consistent and recognisable; never use the real retailer logo artwork.

## 5. PWA (mobile installable, safe/static)
- Add `manifest.webmanifest`: name "IAG Cape Town Grocery Deals & Discounts", short_name "IAG CT Deals", description, start_url "/", display "standalone", background_color `#F7F4EE`, theme_color `#1E6A4A`, icons 192/512 PNG (and maskable if easy) with custom "GD" ledger mark.
- Add `<meta name="theme-color">`, Apple touch icon/link, manifest link.
- Add simple service worker for static shell/cache-first app assets (no API/scrape). Register safely; fail quietly.
- No push notifications, no background sync to retailer sources.

## 6. Layout cues to beat PriceCheck/PriceView (reference only)
- Beat their clarity: bigger product image, bigger "Save R" value, one-glance deal type (reward/general), visible source + last checked on every card.
- Beat their appeal: warmer paper palette, tactile cards, better typography, calmer but confident hierarchy.
- Do NOT copy: their grid, colours, filters, header, logo, copy, or card structure.

## 7. Quick build checks
- Mobile: 2-column card grid or stacked cards; basket as bottom drawer; 44px tap targets.
- Desktop: deals grid/list left, sticky basket/rank right.
- "Sample data preview" remains visible.
- No broken images, no external icon libraries, no copied retailer logos.
