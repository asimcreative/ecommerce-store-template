// Checkout: contact and address form with Pakistani city list, payment
// methods (cash on delivery, bank transfer, mobile wallet), live totals by
// city and payment method, accessible validation and the saved order.

import { loadAll, showLoadError } from '../data.js';
import { resolveLines, cartTotals, paymentAllowed, DEFAULT_MAX_QTY } from '../lib/cart.js';
import { validateCheckout, findCity, buildOrder, formatMobile, normalizeMobile, deliveryEstimate } from '../lib/checkout.js';
import { formatPKR } from '../lib/money.js';
import { productArt } from '../lib/art.js';
import { readCart, saveOrder, clearCart } from '../storage.js';
import { escapeHtml, icon } from '../ui.js';

const form = document.getElementById('checkout-form');
const root = document.getElementById('checkout-root');
const emptyBox = document.getElementById('checkout-empty');
const citySelect = document.getElementById('city');
const payOptions = document.getElementById('pay-options');
const summary = document.getElementById('error-summary');
const totalsEl = document.getElementById('checkout-totals');
const deliveryNote = document.getElementById('delivery-note');

const FIELDS = ['name', 'phone', 'email', 'address', 'city', 'postal', 'payment', 'notes'];
const LABELS = { name: 'Full name', phone: 'Mobile number', email: 'Email', address: 'Street address', city: 'City', postal: 'Postal code', payment: 'Payment', notes: 'Order notes' };

let settings;
let cities = [];
let lines = [];
let submitted = false;

function values() {
  const data = new FormData(form);
  return Object.fromEntries(FIELDS.map((f) => [f, String(data.get(f) ?? '')]));
}

function currentTotals(paymentId = values().payment) {
  const city = findCity(citySelect.value, cities);
  return cartTotals(lines, settings, { couponCode: readCart().coupon, zone: city?.zone || null, paymentId: paymentId || null });
}

/* Building the form ------------------------------------------------------- */
function fillCities(provinces) {
  const popular = cities.filter((c) => c.zone === 'metro' || c.zone === 'major');
  const groups = [`<optgroup label="Popular cities">${popular.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('')}</optgroup>`];
  for (const province of provinces) {
    const list = cities.filter((c) => c.province === province.code);
    if (list.length) groups.push(`<optgroup label="${escapeHtml(province.name)}">${list.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('')}</optgroup>`);
  }
  citySelect.insertAdjacentHTML('beforeend', groups.join(''));
}

const PAY_ICONS = { cod: 'cash', bank: 'bank', wallet: 'wallet' };

function renderPayments() {
  // Check each limit against the total with that method's own fee.
  const allowedIds = settings.payments.filter((p) => paymentAllowed(p, currentTotals(p.id).total)).map((p) => p.id);
  const wanted = values().payment || 'cod';
  const chosen = allowedIds.includes(wanted) ? wanted : allowedIds[0];
  payOptions.innerHTML = settings.payments.map((p) => {
    const allowed = allowedIds.includes(p.id);
    const fee = p.fee ? `+ ${formatPKR(p.fee)}` : 'No fee';
    const note = allowed ? p.note : `Not available for orders over ${formatPKR(p.maxOrder)}.`;
    return `<label class="pay-option">
      <input type="radio" name="payment" value="${p.id}"${p.id === chosen && allowed ? ' checked' : ''}${allowed ? '' : ' disabled'} aria-describedby="pay-note-${p.id}">
      <span class="title">${icon(PAY_ICONS[p.id] || 'cash')}${escapeHtml(p.label)}</span>
      <span class="fee">${fee}</span>
      <span class="note" id="pay-note-${p.id}">${escapeHtml(note)}</span>
    </label>`;
  }).join('');
}

/* Summary ----------------------------------------------------------------- */
function renderSummary() {
  document.getElementById('mini-lines').innerHTML = lines.map((line, i) => {
    const hex = line.product.colors.find((c) => c.name === line.variant.color)?.hex;
    return `<li class="mini-line">
      <span class="thumb">${productArt({ art: line.product.art, color: hex, uid: `mini-${i}` })}<span class="q" aria-hidden="true">${line.qty}</span></span>
      <span><span class="name">${escapeHtml(line.product.name)}</span><br><span class="sub">${line.qty} x ${escapeHtml([line.variant.color, line.variant.size].filter(Boolean).join(', '))}</span></span>
      <span>${formatPKR(line.lineTotal)}</span>
    </li>`;
  }).join('');

  const totals = currentTotals();
  const city = findCity(citySelect.value, cities);
  totalsEl.innerHTML = `
    <dt>Subtotal</dt><dd>${formatPKR(totals.subtotal)}</dd>
    ${totals.discount ? `<div class="discount" style="display: contents"><dt>Discount (${escapeHtml(totals.coupon.code)})</dt><dd>-${formatPKR(totals.discount)}</dd></div>` : ''}
    <dt>Delivery${city ? ` to ${escapeHtml(city.name)}` : ''}</dt><dd>${totals.shippingKnown ? (totals.shipping ? formatPKR(totals.shipping) : 'Free') : 'Choose a city'}</dd>
    ${totals.paymentFee ? `<dt>Cash on delivery fee</dt><dd>${formatPKR(totals.paymentFee)}</dd>` : ''}
    <dt class="total">Total</dt><dd class="total">${formatPKR(totals.total)}</dd>`;
  deliveryNote.textContent = city
    ? `Delivery to ${city.name} usually takes ${deliveryEstimate(city.zone, settings.shipping)}.`
    : 'Choose your city to see the delivery fee and time.';
  document.getElementById('place-order').textContent = `Place order: ${formatPKR(totals.total)}`;
}

/* Validation -------------------------------------------------------------- */
function showErrors(errors) {
  for (const field of FIELDS) {
    const message = errors[field];
    const error = document.getElementById(`${field}-error`);
    const control = field === 'payment' ? payOptions : form.elements[field];
    if (error) {
      error.hidden = !message;
      error.innerHTML = message ? `${icon('alert')}${escapeHtml(message)}` : '';
    }
    if (control && control.setAttribute) {
      if (message) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    }
  }
}

function validate() {
  const errors = validateCheckout(values(), { cities, payments: settings.payments, total: currentTotals().total });
  showErrors(errors);
  return errors;
}

function showSummary(errors) {
  const keys = Object.keys(errors);
  summary.hidden = keys.length === 0;
  if (!keys.length) return;
  summary.innerHTML = `<h2>Please fix ${keys.length === 1 ? 'this' : `these ${keys.length}`} before placing the order</h2><ul>${keys.map((k) => {
    const target = k === 'payment' ? 'pay-options' : k;
    return `<li><a href="#${target}">${escapeHtml(LABELS[k])}: ${escapeHtml(errors[k])}</a></li>`;
  }).join('')}</ul>`;
  summary.focus();
}

summary.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  const target = document.getElementById(link.getAttribute('href').slice(1));
  const focusable = target.matches('input, select, textarea') ? target : target.querySelector('input:not(:disabled)');
  focusable?.focus();
  target.scrollIntoView({ block: 'center' });
});

/* Events ------------------------------------------------------------------ */
form.addEventListener('change', (event) => {
  if (event.target === citySelect) renderPayments();
  renderSummary();
  if (submitted) validate();
});

form.elements.phone.addEventListener('blur', (event) => {
  if (normalizeMobile(event.target.value)) event.target.value = formatMobile(event.target.value);
  if (submitted) validate();
});
for (const name of ['name', 'email', 'address', 'postal', 'notes']) {
  form.elements[name].addEventListener('blur', () => { if (submitted) validate(); });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  submitted = true;
  if (lines.some((l) => l.issue === 'sold-out') || !lines.some((l) => l.qty > 0)) {
    summary.hidden = false;
    summary.innerHTML = `<h2>Your cart needs attention</h2><p>Some items sold out. <a href="cart.html">Go back to the cart</a> to update it.</p>`;
    summary.focus();
    return;
  }
  const errors = validate();
  if (Object.keys(errors).length) {
    showSummary(errors);
    return;
  }
  summary.hidden = true;
  const city = findCity(citySelect.value, cities);
  const order = buildOrder({ lines, totals: currentTotals(), values: values(), city, settings });
  saveOrder(order);
  clearCart();
  location.assign(`success.html?order=${encodeURIComponent(order.number)}`);
});

/* Start ------------------------------------------------------------------- */
loadAll(['products', 'store', 'cities']).then(([products, storeSettings, cityData]) => {
  settings = storeSettings;
  cities = cityData.cities;
  ({ lines } = resolveLines(readCart(), products, { maxQty: settings.maxQtyPerLine || DEFAULT_MAX_QTY }));
  lines = lines.filter((l) => l.qty > 0 || l.issue === 'sold-out');
  if (!lines.length) {
    root.hidden = true;
    emptyBox.hidden = false;
    return;
  }
  fillCities(cityData.provinces);
  renderPayments();
  renderSummary();
}).catch(showLoadError);
