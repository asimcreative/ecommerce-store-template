// Small rendering helpers shared by the pages. They return HTML strings; all
// text that comes from data is escaped.

import { formatPKR, percentOff } from './lib/money.js';
import { productArt, swatchStyle } from './lib/art.js';
import { priceRange, isInStock, isOnSale, defaultVariant } from './lib/catalog.js';

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

export function icon(name, className = 'icon') {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="assets/img/icons.svg#i-${name}"></use></svg>`;
}

export const productUrl = (product, params = {}) => {
  const query = new URLSearchParams({ id: product.id, ...params });
  return `product.html?${query}`;
};

export const categoryUrl = (id) => `category.html?c=${encodeURIComponent(id)}`;

/** Price with an optional struck-through compare-at price. */
export function priceHtml(price, compareAt, { from = false } = {}) {
  const sale = compareAt && compareAt > price;
  const now = `<span class="${sale ? 'now-sale' : ''}">${from ? 'From ' : ''}${formatPKR(price)}</span>`;
  if (!sale) return `<span class="price">${now}</span>`;
  return `<span class="price"><span class="visually-hidden">Sale price</span>${now}<span class="visually-hidden">, was</span> <s class="was">${formatPKR(compareAt)}</s></span>`;
}

export function ratingHtml(rating, reviews) {
  return `<span class="rating"><span class="stars" style="--rating: ${Number(rating) || 0}" aria-hidden="true"></span><span class="visually-hidden">Rated ${rating} out of 5,</span> <span>${rating} (${reviews}<span class="visually-hidden"> reviews</span>)</span></span>`;
}

const NEW_DAYS = 21;

/** Date of the most recently added product. "New" badges are relative to it, so the demo never goes stale. */
export function newestDate(products) {
  return products.reduce((max, p) => (p.added > max ? p.added : max), '');
}

export function isNew(product, newest) {
  if (!newest) return false;
  return (new Date(`${newest}T00:00:00`) - new Date(`${product.added}T00:00:00`)) / 86400000 <= NEW_DAYS;
}

/** One product card as an <li>. uid keeps SVG ids unique on the page. */
export function productCard(product, { uid = product.id, heading = 'h3', newest = '' } = {}) {
  const range = priceRange(product);
  const variant = defaultVariant(product);
  const color = product.colors.find((c) => c.name === variant?.color) || product.colors[0];
  const inStock = isInStock(product);
  const off = percentOff(product.price, product.compareAt);
  const badges = [
    !inStock ? '<span class="badge badge-soldout">Sold out</span>' : '',
    inStock && isOnSale(product) ? `<span class="badge badge-sale">-${off}%</span>` : '',
    inStock && isNew(product, newest) ? '<span class="badge badge-new">New</span>' : '',
  ].join('');
  const swatches = product.colors.map((c) => `<li style="${swatchStyle(c.hex)}"></li>`).join('');
  return `<li class="product-card${inStock ? '' : ' is-soldout'}">
    <div class="media">${productArt({ art: product.art, color: color.hex, uid: `c-${uid}` })}<div class="badges">${badges}</div></div>
    <${heading}><a href="${productUrl(product)}">${escapeHtml(product.name)}</a></${heading}>
    <div class="meta">${priceHtml(range.min, product.compareAt ? product.compareAt + (range.min - product.price) : null, { from: range.max > range.min })}</div>
    <div class="meta">${ratingHtml(product.rating, product.reviews)}<span class="visually-hidden">Colours: ${escapeHtml(product.colors.map((c) => c.name).join(', '))}</span><ul class="swatches" aria-hidden="true">${swatches}</ul></div>
  </li>`;
}

export function skeletonCards(count) {
  return Array.from({ length: count }, () => '<li class="product-card" aria-hidden="true"><div class="skeleton"></div></li>').join('');
}
