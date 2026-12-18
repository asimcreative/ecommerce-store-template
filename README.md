# Sitara Store: free HTML ecommerce store template with cart and cash on delivery checkout

Sitara Store is a free, open-source **ecommerce store template in plain HTML, CSS and vanilla JavaScript** for developers and small shops that need a complete online store front end, built by [Muhammad Asim Saleem](https://www.asimsaleem.dev). It has a home page, a category page with filters and sorting, a product page with colour and size variants and an image gallery, a shopping cart saved in `localStorage`, a checkout with **cash on delivery (COD)** and a list of Pakistani cities, an order success page and a 404 page. Prices are in **PKR**. Light and dark themes are included, and there are no frameworks, no build step, no CDN and no trackers.

[![License: MIT](https://img.shields.io/badge/license-MIT-0f5c4d.svg)](LICENSE)
![No dependencies](https://img.shields.io/badge/runtime%20dependencies-0-1c6e40.svg)
![HTML CSS JS](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20JS-b8731a.svg)
[![CI](https://github.com/asimcreative/ecommerce-store-template/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/ecommerce-store-template/actions/workflows/ci.yml)

**Live demo:** <https://asimcreative.github.io/ecommerce-store-template/> · **Run locally:** `git clone https://github.com/asimcreative/ecommerce-store-template.git && cd ecommerce-store-template && npm start`

![Sitara Store home page with a hero banner, a pashmina shawl and a waistcoat](assets/img/og-image.png)

## Pages

| Page | File | What it does |
| --- | --- | --- |
| Home | `index.html` | Hero, store perks, category tiles, bestsellers, a discount code banner, new arrivals and a newsletter form |
| Category and search | `category.html?c=women` | Filters for category, price, size, colour, stock and sale, five sort orders, removable filter chips, pagination, a filter drawer on phones. Every filter is kept in the URL (`?c=men&size=M,L&sort=price-asc`) so results can be shared and the back button works |
| Product | `product.html?id=p-101` | Gallery with three views and keyboard control, colour swatches and size buttons with stock per variant, sold-out sizes disabled, sale price and savings, quantity stepper, add to cart, delivery and returns info, related products. The chosen variant is kept in the URL |
| Cart | `cart.html` | Quantity steppers capped at stock, remove, warnings for sold-out or reduced items, discount codes, free delivery progress bar, sale savings |
| Checkout | `checkout.html` | Contact, address, 170+ Pakistani cities grouped by province, delivery fee and time by city, cash on delivery, bank transfer or mobile wallet, a COD limit, live totals, validation with an error summary |
| Order success | `success.html?order=SS-261216-4821` | Order number, next steps for the chosen payment method, bank details for transfers, receipt, print button and a "Send order on WhatsApp" link with the order summary |
| 404 | `404.html` | Self-contained error page. GitHub Pages serves it for any missing URL |

## Features

- **Real store logic, tested:** prices in whole rupees (no floating point errors), variant prices (a King bedsheet costs more than a Single), stock limits per variant, a per-line maximum, percentage, fixed and free-delivery coupons with caps and minimums, delivery fees by city zone, free delivery over a threshold and a cash on delivery fee and order limit.
- **Made for Pakistan:** PKR formatting (`Rs 12,500`), cash on delivery, bank transfer with IBAN details, JazzCash and Easypaisa as mobile wallet options, mobile number validation that accepts `0300 1234567`, `+92 300 1234567`, `+92 0300 1234567` and `923001234567`, five digit postal codes and 172 cities with their provinces.
- **Cart in `localStorage`:** survives reloads and stays in sync across open tabs. If storage is blocked, the store still works for the current page. Prices are never stored in the cart: they are read from the catalogue every time, so a changed price or a sold-out item is noticed.
- **Product art without photos:** every product is drawn as an SVG in the colour of the chosen variant, with front, close-up and fabric views. Nothing is downloaded from other sites. Swap in your own photos when you have them.
- **Data from JSON:** products, categories, cities and store settings live in `data/`. Swap the `fetch` calls in `assets/js/data.js` for your API.
- **Accessible:** skip link, landmarks, one `h1` per page, labelled controls, visible focus, `aria-current` in navigation and pagination, live regions for results and stock, an error summary that links to each field, a focus-trapped filter drawer and WCAG AA colour contrast in both themes.
- **Light and dark themes** follow the system setting until the shopper picks one. A tiny script in `<head>` applies the theme before the page paints.
- **Responsive** down to 360px wide, and **reduced motion** is respected.
- **SEO ready:** meta descriptions, canonical URL, Open Graph and Twitter card tags, and a social preview image.

## Quick start

```bash
git clone https://github.com/asimcreative/ecommerce-store-template.git
cd ecommerce-store-template
npm start
```

Then open <http://127.0.0.1:8080/>. `npm start` runs a tiny static server (`scripts/serve.mjs`, no dependencies) that also serves `404.html` for unknown paths, like GitHub Pages does.

Any static server works: `python -m http.server 8080`, the VS Code Live Server extension, nginx, Apache and so on. Opening the files straight from disk (`file://`) will not load the data, because browsers block ES modules and `fetch()` there. The page shows a message explaining this.

To publish on GitHub Pages, push the repository and enable Pages for the `main` branch, root folder. All paths are relative, so the store also works from a subfolder on any host. Change the absolute links in `404.html` to your own address.

### Try it

1. Open a product, pick a colour and size and add it to the cart.
2. In the cart, try the codes `WELCOME10`, `SAVE500` and `FREESHIP`.
3. At checkout, change the city to see the delivery fee change, and pick cash on delivery or bank transfer.
4. Place the order. It is saved in your browser only; nothing is sent anywhere.

## Customise

### Products and categories

Products live in `data/products.json`. Each one has colour variants and, optionally, sizes. There is one variant per colour and size, with its own SKU and stock, and an optional `price` when that variant costs more:

```json
{
  "id": "p-301",
  "name": "Cotton Bedsheet Set",
  "category": "home",
  "art": "bedsheet",
  "price": 4290,
  "compareAt": 4990,
  "rating": 4.6,
  "reviews": 251,
  "added": "2026-09-05",
  "featured": true,
  "description": "Percale cotton bedsheet with matching pillow covers.",
  "details": ["Fabric: 200 thread count percale"],
  "colors": [{ "name": "White", "hex": "#f2f1ec" }],
  "sizes": ["Single", "King"],
  "variants": [
    { "sku": "P-301-WHITE-SINGLE", "color": "White", "size": "Single", "stock": 12 },
    { "sku": "P-301-WHITE-KING", "color": "White", "size": "King", "price": 6490, "stock": 0 }
  ]
}
```

`compareAt` is the old price shown struck through. `art` picks the SVG drawing (`kurta`, `kurti`, `suit`, `waistcoat`, `shawl`, `khussa`, `chappal`, `watch`, `handbag`, `wallet`, `cushion`, `bedsheet`, `rug`, `lamp`, `mug`, `sunglasses`). Categories are in `data/categories.json`; if you add one, also add it to the header links in each page.

### Delivery, payments and coupons

`data/store.json` holds the store name, WhatsApp number, delivery zones and fees, the free delivery threshold, payment methods (with the COD fee and limit), bank details and coupons:

```json
{
  "shipping": {
    "freeOver": 5000,
    "zones": {
      "metro": { "label": "Karachi, Lahore, Islamabad and Rawalpindi", "fee": 150, "days": "1-2" },
      "other": { "label": "Rest of Pakistan", "fee": 250, "days": "3-5" }
    }
  },
  "coupons": [
    { "code": "WELCOME10", "type": "percent", "value": 10, "maxDiscount": 1000 },
    { "code": "SAVE500", "type": "fixed", "value": 500, "minSubtotal": 4000 },
    { "code": "FREESHIP", "type": "shipping" }
  ]
}
```

Cities and their delivery zone are in `data/cities.json`. Move a city to another zone by changing its `zone`.

### Colours and fonts

All colours come from CSS custom properties at the top of `assets/css/store.css`, with a second set for the dark theme:

```css
:root {
  --primary: #7c2335;        /* buttons, links, focus ring */
  --primary-hover: #651a2a;
  --primary-soft: #f6e6ea;
  --accent: #b8731a;         /* cart badge, highlights */
  --font-serif: Georgia, serif;
}
```

Keep text at 4.5:1 contrast or more against its background.

### Connect a real backend

The pages only talk to the outside world in two places:

- `assets/js/data.js` loads the JSON files. Point it at your API or product feed.
- `assets/js/pages/checkout.js` saves the order with `saveOrder()` and opens the success page. Replace that with a `POST` to your server (Laravel, WooCommerce REST API, a serverless function), then redirect with the order number it returns.

### Header and footer

The header and footer are repeated in each page so every file works on its own without a build step. If you change a menu item, change it in all six store pages. `npm test` fails if they differ.

### Remove the credit

The footer says "Built by Asim Saleem" with a link. You are free to remove it or replace it with your own. The MIT license only asks you to keep the license notice in the source.

## Project structure

```
index.html  category.html  product.html  cart.html
checkout.html  success.html  404.html
assets/
  css/store.css         design tokens, themes, components, print styles
  img/                  icon sprite, favicon, social preview image
  js/
    theme-init.js       applies the saved theme before first paint
    app.js              header: theme switch, mobile menu, cart count, toasts
    data.js             loads data/*.json
    storage.js          cart and orders in localStorage
    ui.js               product cards, prices, ratings
    lib/                pure modules, unit tested in Node
      money.js  catalog.js  url-state.js  cart.js  checkout.js  art.js
    pages/              one module per page
data/                   products, categories, cities, store settings
scripts/serve.mjs       local preview server
test/                   node:test suites
```

## Tests

```bash
npm install
npm test
```

`npm test` runs two things, both offline:

1. **html-validate** on every HTML file.
2. **Node's test runner** (`node --test`) with:
   - unit tests for PKR formatting, filtering, sorting, facets, pagination and URL state, cart maths (stock caps, coupons, delivery zones, COD fee and limit), checkout validation (Pakistani mobiles, cities, postal codes), the order record and WhatsApp message, the SVG product art and card rendering;
   - site checks: every local `href` and `src` resolves, scripts only use icons, data files and modules that exist, nothing is loaded from another origin, every page has a title, description, one `h1`, one `main` and the credit link, every form control has a label, the header and footer match on every page, and the demo data is consistent (unique SKUs, one variant per colour and size, valid cities and zones).

## FAQ

### Is the Sitara Store template free?

Yes. It is open source under the [MIT licence](LICENSE), so you can use it for personal and client stores. Keep the licence notice in the source; the footer credit can be removed.

### Is this a real shop? Can it take payments?

It is a front-end template. Orders are saved in the browser to show the full flow. Connect the checkout to your own backend or platform to take real orders (see "Connect a real backend").

### Can I use it with Laravel, WordPress or Shopify?

Yes. Copy the HTML into Blade views, a WordPress theme or Liquid templates and feed the same data shape from your backend. The CSS and the pure modules in `assets/js/lib/` do not depend on how the data arrives.

### How do I change the currency?

Change `formatPKR()` in `assets/js/lib/money.js` (for example the `Rs` symbol) and the prices in `data/`. All amounts are whole numbers, which suits rupees; for currencies with cents, store amounts in cents and divide when formatting.

### Why is cash on delivery not available for my order?

The demo limits COD to Rs 50,000 (`maxOrder` in `data/store.json`), which is common for couriers in Pakistan. Raise or remove the limit there.

### Why do products have drawings instead of photos?

So the template ships with no stock photos and no image requests. Replace the `productArt()` calls (in `assets/js/ui.js` and the page modules) with `<img>` tags for your own photos.

### Does it work without JavaScript?

The header, navigation, search form and footer do. Product lists, the cart and checkout need JavaScript.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari (2023 and later). The template uses ES modules, CSS custom properties, `color-mix()`, `:has()` and the `<search>` element (older browsers treat it as a plain container).

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem.

Built by [Asim Saleem](https://www.asimsaleem.dev).
