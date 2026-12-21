// Cart page: lines with quantity steppers, stock warnings, discount codes,
// the free delivery progress bar and the order summary.

import { loadAll, showLoadError } from '../data.js';
import { resolveLines, cartTotals, setQty, removeItem, findCoupon, DEFAULT_MAX_QTY } from '../lib/cart.js';
import { formatPKR } from '../lib/money.js';
import { productArt, swatchStyle } from '../lib/art.js';
import { readCart, writeCart } from '../storage.js';
import { escapeHtml, icon, productUrl, priceHtml } from '../ui.js';

const root = document.getElementById('cart-root');
const empty = document.getElementById('cart-empty');
const linesEl = document.getElementById('cart-lines');
const notices = document.getElementById('cart-notices');
const totalsEl = document.getElementById('cart-totals');
const progress = document.getElementById('ship-progress');
const couponForm = document.getElementById('coupon-form');
const couponBox = document.getElementById('coupon-box');
const couponMsg = document.getElementById('coupon-msg');
const checkoutLink = document.getElementById('checkout-link');

let products = [];
let settings;

function lineHtml(line, index) {
  const { product, variant } = line;
  const hex = product.colors.find((c) => c.name === variant.color)?.hex;
  const url = productUrl(product, variant.size ? { color: variant.color, size: variant.size } : { color: variant.color });
  const issue = line.issue === 'sold-out'
    ? `<p class="notice notice-error issue">${icon('alert')}This option has sold out. Remove it to continue.</p>`
    : line.issue === 'reduced'
      ? `<p class="notice notice-warning issue">${icon('alert')}Only ${line.maxQty} left, so we lowered the quantity from ${line.requestedQty}.</p>`
      : '';
  const name = escapeHtml(product.name);
  return `<li class="cart-line" data-key="${escapeHtml(line.key)}">
    <a class="thumb" href="${escapeHtml(url)}" tabindex="-1" aria-hidden="true">${productArt({ art: product.art, color: hex, uid: `cart-${index}` })}</a>
    <div>
      <h3><a href="${escapeHtml(url)}">${name}</a></h3>
      <p class="variant"><span class="dot" style="${swatchStyle(hex)}"></span>${escapeHtml(variant.color)}${variant.size ? ` &middot; Size ${escapeHtml(variant.size)}` : ''}</p>
      <div>${priceHtml(line.unitPrice, line.compareAt)} <span class="muted">each</span></div>
      <div class="controls">
        ${line.issue === 'sold-out' ? '' : `<div class="qty" role="group" aria-label="Quantity for ${name}">
          <button type="button" data-step="-1" aria-label="Decrease quantity of ${name}"${line.qty <= 1 ? ' disabled' : ''}>${icon('minus')}</button>
          <input type="number" inputmode="numeric" min="1" max="${line.maxQty}" value="${line.qty}" aria-label="Quantity of ${name}">
          <button type="button" data-step="1" aria-label="Increase quantity of ${name}"${line.qty >= line.maxQty ? ' disabled' : ''}>${icon('plus')}</button>
        </div>`}
        <button type="button" class="btn btn-ghost remove" data-action="remove">${icon('trash')}Remove<span class="visually-hidden"> ${name}</span></button>
      </div>
    </div>
    <p class="line-total"><span class="visually-hidden">Line total </span>${formatPKR(line.lineTotal)}</p>
    ${issue}
  </li>`;
}

function render({ focusKey, focusSelector } = {}) {
  const cart = readCart();
  const { lines, missing } = resolveLines(cart, products, { maxQty: settings.maxQtyPerLine || DEFAULT_MAX_QTY });

  // Drop items that no longer exist in the catalogue.
  if (missing.length) {
    writeCart({ ...cart, items: cart.items.filter((item) => !missing.includes(item)) });
    notices.innerHTML = `<p class="notice notice-warning">${icon('info')}${missing.length === 1 ? 'One item is' : `${missing.length} items are`} no longer available and ${missing.length === 1 ? 'was' : 'were'} removed.</p>`;
  }

  root.removeAttribute('aria-busy');
  const isEmpty = lines.length === 0;
  root.hidden = isEmpty;
  empty.hidden = !isEmpty;
  document.getElementById('cart-intro').hidden = isEmpty;
  if (isEmpty) return;

  linesEl.innerHTML = lines.map(lineHtml).join('');

  const totals = cartTotals(lines, settings, { couponCode: cart.coupon });
  const blocked = lines.some((l) => l.issue === 'sold-out');
  checkoutLink.setAttribute('aria-disabled', String(blocked));
  checkoutLink.classList.toggle('is-blocked', blocked);

  // Coupon area.
  if (totals.coupon) {
    couponBox.innerHTML = `<div class="coupon-applied"><span>${icon('tag')} <strong>${escapeHtml(totals.coupon.code)}</strong>: ${escapeHtml(totals.coupon.label)}</span><button type="button" class="btn btn-ghost" data-action="remove-coupon">Remove<span class="visually-hidden"> code ${escapeHtml(totals.coupon.code)}</span></button></div>`;
    couponForm.hidden = true;
  } else {
    couponBox.innerHTML = '';
    couponForm.hidden = false;
    if (cart.coupon && totals.couponError) {
      couponMsg.className = 'coupon-msg error';
      couponMsg.textContent = `${cart.coupon}: ${totals.couponError}`;
    }
  }

  // Free delivery progress.
  const freeOver = settings.shipping.freeOver;
  if (totals.freeShippingRemaining > 0) {
    const pct = Math.round(((freeOver - totals.freeShippingRemaining) / freeOver) * 100);
    progress.innerHTML = `<p>Add <strong>${formatPKR(totals.freeShippingRemaining)}</strong> more for free delivery.</p><div class="bar" role="progressbar" aria-label="Progress to free delivery" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="--progress: ${pct}%"></span></div>`;
  } else {
    progress.innerHTML = `<p class="notice notice-success">${icon('truck')}Your order gets free delivery.</p>`;
  }

  totalsEl.innerHTML = `
    <dt>Subtotal (${totals.count} ${totals.count === 1 ? 'item' : 'items'})</dt><dd>${formatPKR(totals.subtotal)}</dd>
    ${totals.discount ? `<div class="discount" style="display: contents"><dt>Discount (${escapeHtml(totals.coupon.code)})</dt><dd>-${formatPKR(totals.discount)}</dd></div>` : ''}
    <dt>Delivery</dt><dd>${totals.shippingKnown ? (totals.shipping ? formatPKR(totals.shipping) : 'Free') : 'Calculated at checkout'}</dd>
    ${totals.savings ? `<dt>You save on sale prices</dt><dd>${formatPKR(totals.savings)}</dd>` : ''}
    <dt class="total">Total</dt><dd class="total">${formatPKR(totals.total)}</dd>`;

  if (focusKey) {
    const line = linesEl.querySelector(`[data-key="${CSS.escape(focusKey)}"]`);
    (line?.querySelector(focusSelector) || line?.querySelector('input') || document.querySelector('h1')).focus();
  }
}

function changeQty(key, qty, focusSelector) {
  const line = resolveLines(readCart(), products).lines.find((l) => l.key === key);
  writeCart(setQty(readCart(), key, qty, { stock: line?.variant.stock ?? Infinity, maxQty: settings.maxQtyPerLine }));
  render({ focusKey: key, focusSelector });
}

linesEl.addEventListener('click', (event) => {
  const lineEl = event.target.closest('.cart-line');
  if (!lineEl) return;
  const key = lineEl.dataset.key;
  const step = event.target.closest('[data-step]');
  if (step) {
    const input = lineEl.querySelector('input');
    changeQty(key, Number(input.value) + Number(step.dataset.step), `[data-step="${step.dataset.step}"]`);
  }
  if (event.target.closest('[data-action="remove"]')) {
    const name = lineEl.querySelector('h3').textContent;
    const next = lineEl.nextElementSibling?.dataset.key || lineEl.previousElementSibling?.dataset.key;
    writeCart(removeItem(readCart(), key));
    notices.innerHTML = `<p class="notice" role="status">${icon('check')}Removed ${escapeHtml(name)}.</p>`;
    render({ focusKey: next, focusSelector: '[data-action="remove"]' });
  }
});

linesEl.addEventListener('change', (event) => {
  if (event.target.matches('input')) changeQty(event.target.closest('.cart-line').dataset.key, event.target.value, 'input');
});

couponForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = couponForm.elements.coupon;
  const code = input.value.trim().toUpperCase();
  if (!code) {
    couponMsg.className = 'coupon-msg error';
    couponMsg.textContent = 'Enter a discount code.';
    input.focus();
    return;
  }
  const coupon = findCoupon(code, settings.coupons);
  if (!coupon) {
    couponMsg.className = 'coupon-msg error';
    couponMsg.textContent = `${code} is not a valid code.`;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  input.removeAttribute('aria-invalid');
  writeCart({ ...readCart(), coupon: coupon.code });
  input.value = '';
  const { lines } = resolveLines(readCart(), products, { maxQty: settings.maxQtyPerLine || DEFAULT_MAX_QTY });
  const totals = cartTotals(lines, settings, { couponCode: coupon.code });
  couponMsg.className = totals.couponError ? 'coupon-msg error' : 'coupon-msg ok';
  couponMsg.textContent = totals.couponError ? `${coupon.code}: ${totals.couponError}` : `${coupon.code} applied.`;
  render();
});

couponBox.addEventListener('click', (event) => {
  if (!event.target.closest('[data-action="remove-coupon"]')) return;
  writeCart({ ...readCart(), coupon: null });
  couponMsg.className = 'coupon-msg';
  couponMsg.textContent = 'Discount code removed.';
  render();
  couponForm.elements.coupon.focus();
});

checkoutLink.addEventListener('click', (event) => {
  if (checkoutLink.getAttribute('aria-disabled') === 'true') {
    event.preventDefault();
    notices.innerHTML = `<p class="notice notice-error" role="alert">${icon('alert')}Remove sold out items before checkout.</p>`;
  }
});

// Another tab changed the cart.
window.addEventListener('storage', () => render());

loadAll(['products', 'store']).then(([productData, storeSettings]) => {
  products = productData;
  settings = storeSettings;
  render();
}).catch((error) => {
  root.removeAttribute('aria-busy');
  showLoadError(error);
});
