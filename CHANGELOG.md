# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Security

- The local preview server (`npm start`, `scripts/serve.mjs`) served hidden files such as `/.git/config` and `/.git/HEAD`, also when the dot was hidden behind an encoded backslash (`/%5C.git%5Cconfig`). Any path with a segment that starts with a dot now gets 404. The server already listened on 127.0.0.1 only, so this was reachable from the same machine, not the network.

## 1.0.1 - 2026-12-21

### Fixed

- Checkout rejected Pakistani mobile numbers typed with both the country code and the leading 0, such as `+92 0300 1234567` or `0092 0300 1234567`, a very common way of writing them. They are now accepted and saved as `03001234567`.
- Setting `maxQtyPerLine` in `data/store.json` above 10 had no effect: the cart was cut back to 10 per line every time it was read from storage. The store's own limit now decides, also in the discount code message on the cart page.
- The "In stock" filter ignored the chosen size and colour, so a product whose chosen size was sold out was still listed when another size was available. It now lists a product only when a variant in the chosen size and colour is in stock.

## 1.0.0 - 2026-12-16

### Added

- Home page (`index.html`): hero, store perks, category tiles, bestsellers, a discount code banner, new arrivals and a newsletter form.
- Category and search page (`category.html`): filters for category, price, size, colour, stock and sale, five sort orders, filter chips, pagination, a filter drawer on small screens and state kept in the URL.
- Product page (`product.html`): gallery with front, close-up and fabric views, colour and size variants with stock per variant, variant prices, quantity stepper, add to cart and related products.
- Cart (`cart.html`): quantity steppers capped at stock, stock warnings, discount codes (percent, fixed and free delivery), free delivery progress and sale savings, saved in `localStorage` and synced across tabs.
- Checkout (`checkout.html`): 172 Pakistani cities grouped by province, delivery fees and times by city zone, cash on delivery with a fee and an order limit, bank transfer, mobile wallet, live totals and accessible validation.
- Order success page (`success.html`) with next steps per payment method, bank details, receipt, print and a WhatsApp order summary, plus a self-contained 404 page.
- Pure modules with `node:test` unit tests: `money.js`, `catalog.js`, `url-state.js`, `cart.js`, `checkout.js` and `art.js` (SVG product art).
- Light and dark themes with no flash on load, responsive layout down to 360px, reduced motion support.
- `npm test`: html-validate on every page plus site checks for links, external requests, meta tags, labels, the shared header and footer, and demo data.
- `npm start`: zero-dependency local preview server.
