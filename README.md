# DinkProScout (`https://dinkproscout.com`)

Independent Pickleball Paddle & Court Shoe Price Comparison Engine across verified US, Canadian, UK, European, Australian, and New Zealand Shopify pro shops and official brand stores.

## Core Architecture

- **Zero npm dependencies**: 100% pure Node.js ESM (`>= 20`).
- **Strict 2-Object Scope (5 Categories + `/deals/`)**:
  1. `power-paddles` (*Power Paddles*, floor `$38` USD)
  2. `hybrid-paddles` (*All-Court & Hybrid Paddles*, floor `$38` USD)
  3. `control-paddles` (*Control & 16mm+ Paddles*, floor `$35` USD)
  4. `raw-carbon-paddles` (*Elongated & Raw Carbon / Kevlar Paddles*, floor `$38` USD)
  5. `pickleball-shoes` (*Pickleball Shoes*, floor `$38` USD)
- **Strict Separation**:
  - `12.7mm`, `13mm`, `14mm`, `15mm`, `16mm`, `19mm`, and `20mm` core thicknesses never merge.
  - `Elongated`, `Hybrid`, and `Widebody` shapes never merge.
  - `Men's`, `Women's`, and `Junior` court shoes never merge.
  - Accessories (balls, bags, covers, overgrips, lead/tungsten tape, erasers, nets, apparel, eyewear, demo/used paddles, and multi-paddle starter bundles) are surgically excluded.
- **Price & Currency Safety**:
  - Queries every store with `&currency=<STORE_CUR>` + `Cookie: cart_currency=<STORE_CUR>` and rejects any `Set-Cookie: cart_currency` mismatch.
  - 72-hour verified per-store fallback cache in `.cache/stores/`.
  - 100% `?variant=ID` deep links on every in-stock offer.
  - Sister-store anti-inflation (`merchantGroup`): pages are `index,follow` only when `>= 2` independent merchant groups hold stock.
- **Morning & Evening Refresh**:
  - GitHub Actions cron at `04:35 UTC` and `16:35 UTC` (`35 4,16 * * *`), backed up by Cloudflare Worker scheduler at `04:47 UTC` and `16:47 UTC`.

## Commands

```bash
# Collect live prices from all enabled stores (updates ECB FX rates + .cache/stores/ + data/catalog.json)
npm run fetch-prices

# Rebuild catalog offline from .cache/stores/
npm run fetch-cached

# Generate static site into dist/
npm run build

# Run offline verification test suite
npm test

# Preview locally on http://localhost:4322
npm run serve
```
