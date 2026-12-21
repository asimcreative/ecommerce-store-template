// Cart logic in whole rupees. The cart itself is a small plain object
// ({ items: [{ key, productId, sku, qty }], coupon }) that is saved in
// localStorage. Prices are never stored in it: they are looked up from the
// catalogue every time, so a changed price or sold-out variant is noticed.

import { variantKey, variantPrice, variantCompareAt } from './catalog.js';
import { formatPKR } from './money.js';

export const DEFAULT_MAX_QTY = 10;

// Sanity limit for quantities read from storage. The store's own limit
// (maxQtyPerLine in data/store.json) is applied when lines are added,
// changed and priced, so it must not be cut to the default here.
const MAX_STORED_QTY = 9999;

export function emptyCart() {
  return { items: [], coupon: null };
}

function clampQty(qty, limit) {
  const whole = Math.floor(Number(qty) || 0);
  return Math.max(0, Math.min(whole, limit));
}

/** Cleans up whatever was read from storage. Unknown shapes become an empty cart. */
export function normalizeCart(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return emptyCart();
  const seen = new Map();
  for (const item of raw.items) {
    if (!item || typeof item.productId !== 'string' || typeof item.sku !== 'string') continue;
    const qty = clampQty(item.qty, MAX_STORED_QTY);
    if (qty < 1) continue;
    const key = variantKey(item.productId, item.sku);
    const existing = seen.get(key);
    if (existing) existing.qty = Math.min(existing.qty + qty, MAX_STORED_QTY);
    else seen.set(key, { key, productId: item.productId, sku: item.sku, qty });
  }
  const coupon = typeof raw.coupon === 'string' && raw.coupon.trim() ? raw.coupon.trim().toUpperCase() : null;
  return { items: [...seen.values()], coupon };
}

/**
 * Adds a variant to the cart. The line quantity is capped at the smaller of
 * maxQty and the stock. Returns the new cart and how many were really added.
 */
export function addItem(cart, { productId, sku, qty = 1 }, { stock = Infinity, maxQty = DEFAULT_MAX_QTY } = {}) {
  const key = variantKey(productId, sku);
  const limit = Math.max(0, Math.min(stock, maxQty));
  const current = cart.items.find((item) => item.key === key);
  const before = current ? current.qty : 0;
  const after = clampQty(before + Math.max(0, Math.floor(Number(qty) || 0)), limit);
  const added = Math.max(0, after - before);
  if (added === 0) return { cart, added: 0, limited: true };
  const items = current
    ? cart.items.map((item) => (item.key === key ? { ...item, qty: after } : item))
    : [...cart.items, { key, productId, sku, qty: after }];
  return { cart: { ...cart, items }, added, limited: added < qty };
}

/** Sets a line quantity. Zero or less removes the line. */
export function setQty(cart, key, qty, { stock = Infinity, maxQty = DEFAULT_MAX_QTY } = {}) {
  const next = clampQty(qty, Math.max(0, Math.min(stock, maxQty)));
  if (next < 1) return removeItem(cart, key);
  return { ...cart, items: cart.items.map((item) => (item.key === key ? { ...item, qty: next } : item)) };
}

export function removeItem(cart, key) {
  return { ...cart, items: cart.items.filter((item) => item.key !== key) };
}

export function itemCount(cart) {
  return cart.items.reduce((sum, item) => sum + item.qty, 0);
}

/**
 * Joins cart items with the catalogue. Items whose product or variant is gone
 * are returned in `missing`. Lines are flagged when stock is lower than the
 * quantity ("reduced") or zero ("sold-out"); their quantity is lowered to
 * what can be shipped so totals stay honest.
 */
export function resolveLines(cart, products, { maxQty = DEFAULT_MAX_QTY } = {}) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = [];
  const missing = [];
  for (const item of cart.items) {
    const product = byId.get(item.productId);
    const variant = product?.variants.find((v) => v.sku === item.sku);
    if (!product || !variant) {
      missing.push(item);
      continue;
    }
    const stock = Math.max(0, variant.stock || 0);
    const limit = Math.min(stock, maxQty);
    const qty = Math.min(item.qty, limit);
    const unitPrice = variantPrice(product, variant);
    const compareAt = variantCompareAt(product, variant);
    lines.push({
      key: item.key,
      product,
      variant,
      qty,
      requestedQty: item.qty,
      maxQty: limit,
      unitPrice,
      compareAt,
      lineTotal: unitPrice * qty,
      issue: stock === 0 ? 'sold-out' : qty < item.qty ? 'reduced' : null,
    });
  }
  return { lines, missing };
}

export function findCoupon(code, coupons = []) {
  const wanted = String(code || '').trim().toUpperCase();
  if (!wanted) return null;
  return coupons.find((c) => c.code.toUpperCase() === wanted) || null;
}

/**
 * Works out what a coupon is worth for a subtotal.
 * Returns { discount, freeShipping, error }. error is a short message when the
 * coupon cannot be used (for example the subtotal is below its minimum).
 */
export function couponValue(coupon, subtotal) {
  if (!coupon) return { discount: 0, freeShipping: false, error: null };
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
    return { discount: 0, freeShipping: false, error: `Add ${formatPKR(coupon.minSubtotal - subtotal)} more to use ${coupon.code}.` };
  }
  if (coupon.type === 'shipping') return { discount: 0, freeShipping: true, error: null };
  let discount = 0;
  if (coupon.type === 'percent') discount = Math.round((subtotal * coupon.value) / 100);
  if (coupon.type === 'fixed') discount = coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  return { discount: Math.max(0, Math.min(discount, subtotal)), freeShipping: false, error: null };
}

/** Delivery fee for a city zone. Free over the threshold (after discounts) or with a free delivery coupon. */
export function shippingFee({ amount, zone, shipping, freeShipping = false }) {
  if (amount <= 0) return 0;
  if (freeShipping) return 0;
  if (shipping.freeOver && amount >= shipping.freeOver) return 0;
  const rule = zone && shipping.zones?.[zone];
  return rule ? rule.fee : shipping.defaultFee ?? 0;
}

/** Whether a payment method can be used for an order total (cash on delivery has a limit). */
export function paymentAllowed(payment, total) {
  if (!payment) return false;
  return !payment.maxOrder || total <= payment.maxOrder;
}

/**
 * Full order totals.
 * settings is data/store.json; zone is the city's delivery zone (or null when
 * no city is chosen yet); paymentId is the chosen payment method.
 */
export function cartTotals(lines, settings, { couponCode = null, zone = null, paymentId = null } = {}) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const savings = lines.reduce((sum, line) => sum + (line.compareAt ? (line.compareAt - line.unitPrice) * line.qty : 0), 0);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const coupon = findCoupon(couponCode, settings.coupons);
  const unknownCoupon = Boolean(couponCode) && !coupon;
  const value = couponValue(coupon, subtotal);
  const afterDiscount = subtotal - value.discount;
  const freeOver = settings.shipping.freeOver || 0;
  const freeByRule = value.freeShipping || (freeOver > 0 && afterDiscount >= freeOver);
  // Without a city the fee is unknown: leave it out of the total and say so.
  const shippingKnown = Boolean(zone) || freeByRule || count === 0;
  const shipping = shippingKnown ? shippingFee({ amount: afterDiscount, zone, shipping: settings.shipping, freeShipping: value.freeShipping }) : 0;
  const payment = (settings.payments || []).find((p) => p.id === paymentId) || null;
  const paymentFee = payment && count ? payment.fee || 0 : 0;
  const total = afterDiscount + shipping + paymentFee;
  return {
    count,
    subtotal,
    savings,
    coupon: coupon && !value.error ? coupon : null,
    couponError: unknownCoupon ? 'This code is not valid.' : value.error,
    discount: value.discount,
    shipping,
    shippingKnown,
    paymentFee,
    total,
    freeShippingRemaining: freeOver && !value.freeShipping ? Math.max(0, freeOver - afterDiscount) : 0,
  };
}
