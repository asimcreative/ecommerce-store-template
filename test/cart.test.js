import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  emptyCart, normalizeCart, addItem, setQty, removeItem, itemCount, resolveLines, findCoupon, couponValue,
  shippingFee, paymentAllowed, cartTotals,
} from '../assets/js/lib/cart.js';

const settings = JSON.parse(readFileSync(new URL('../data/store.json', import.meta.url), 'utf8'));

const products = [
  {
    id: 'k1', price: 3000, compareAt: 4000,
    variants: [
      { sku: 'K1-M', color: 'White', size: 'M', stock: 5 },
      { sku: 'K1-L', color: 'White', size: 'L', stock: 2, price: 3500 },
      { sku: 'K1-XL', color: 'White', size: 'XL', stock: 0 },
    ],
  },
  { id: 'm1', price: 990, variants: [{ sku: 'M1', color: 'Blue', stock: 50 }] },
];

const linesFor = (cart) => resolveLines(cart, products).lines;

test('addItem adds, merges and caps at stock and the per-line maximum', () => {
  let { cart, added } = addItem(emptyCart(), { productId: 'k1', sku: 'K1-M', qty: 2 }, { stock: 5 });
  assert.equal(added, 2);
  ({ cart, added } = addItem(cart, { productId: 'k1', sku: 'K1-M', qty: 2 }, { stock: 5 }));
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].qty, 4);
  const limited = addItem(cart, { productId: 'k1', sku: 'K1-M', qty: 3 }, { stock: 5 });
  assert.equal(limited.added, 1);
  assert.equal(limited.limited, true);
  assert.equal(limited.cart.items[0].qty, 5);
  const none = addItem(limited.cart, { productId: 'k1', sku: 'K1-M', qty: 1 }, { stock: 5 });
  assert.equal(none.added, 0);
  assert.equal(none.cart, limited.cart, 'unchanged cart is returned as is');
  const capped = addItem(emptyCart(), { productId: 'm1', sku: 'M1', qty: 40 }, { stock: 50, maxQty: 10 });
  assert.equal(capped.cart.items[0].qty, 10);
  assert.equal(addItem(emptyCart(), { productId: 'k1', sku: 'K1-XL' }, { stock: 0 }).added, 0);
});

test('setQty, removeItem and itemCount', () => {
  let { cart } = addItem(emptyCart(), { productId: 'k1', sku: 'K1-M', qty: 1 });
  ({ cart } = addItem(cart, { productId: 'm1', sku: 'M1', qty: 3 }));
  assert.equal(itemCount(cart), 4);
  cart = setQty(cart, 'k1::K1-M', 4, { stock: 3 });
  assert.equal(cart.items[0].qty, 3, 'capped at stock');
  cart = setQty(cart, 'k1::K1-M', '2.7');
  assert.equal(cart.items[0].qty, 2, 'whole numbers only');
  cart = setQty(cart, 'k1::K1-M', 0);
  assert.equal(cart.items.length, 1);
  cart = removeItem(cart, 'm1::M1');
  assert.deepEqual(cart.items, []);
  assert.equal(itemCount(cart), 0);
});

test('normalizeCart repairs whatever is in storage', () => {
  assert.deepEqual(normalizeCart(null), emptyCart());
  assert.deepEqual(normalizeCart('nope'), emptyCart());
  assert.deepEqual(normalizeCart({ items: 'x' }), emptyCart());
  const repaired = normalizeCart({
    coupon: ' welcome10 ',
    items: [
      { productId: 'k1', sku: 'K1-M', qty: 4 },
      { productId: 'k1', sku: 'K1-M', qty: 9 },
      { productId: 'm1', sku: 'M1', qty: -2 },
      { productId: 5, sku: 'M1', qty: 1 },
      null,
    ],
  });
  assert.deepEqual(repaired, { coupon: 'WELCOME10', items: [{ key: 'k1::K1-M', productId: 'k1', sku: 'K1-M', qty: 13 }] });
  assert.equal(resolveLines(repaired, products).lines[0].qty, 5, 'the shipped quantity is still capped by stock');
});

test('a store limit above the default survives saving and reading the cart', () => {
  const maxQty = 25;
  const { cart, added } = addItem(emptyCart(), { productId: 'm1', sku: 'M1', qty: 20 }, { stock: 50, maxQty });
  assert.equal(added, 20);
  const reloaded = normalizeCart(JSON.parse(JSON.stringify(cart)));
  const [line] = resolveLines(reloaded, products, { maxQty }).lines;
  assert.deepEqual([line.qty, line.issue], [20, null]);
  // A lower limit still applies to what is already in the cart.
  assert.equal(resolveLines(reloaded, products, { maxQty: 4 }).lines[0].qty, 4);
  // Junk in storage cannot grow without bound.
  assert.equal(normalizeCart({ items: [{ productId: 'm1', sku: 'M1', qty: 1e12 }] }).items[0].qty, 9999);
});

test('resolveLines prices lines and flags stock problems', () => {
  const cart = {
    coupon: null,
    items: [
      { key: 'k1::K1-L', productId: 'k1', sku: 'K1-L', qty: 3 },
      { key: 'k1::K1-XL', productId: 'k1', sku: 'K1-XL', qty: 1 },
      { key: 'gone::X', productId: 'gone', sku: 'X', qty: 1 },
      { key: 'm1::M1', productId: 'm1', sku: 'M1', qty: 2 },
    ],
  };
  const { lines, missing } = resolveLines(cart, products);
  assert.equal(missing.length, 1);
  const [large, soldOut, mug] = lines;
  assert.deepEqual([large.qty, large.unitPrice, large.compareAt, large.lineTotal, large.issue], [2, 3500, 4500, 7000, 'reduced']);
  assert.deepEqual([soldOut.qty, soldOut.lineTotal, soldOut.issue], [0, 0, 'sold-out']);
  assert.deepEqual([mug.qty, mug.lineTotal, mug.compareAt, mug.issue], [2, 1980, null, null]);
});

test('coupons: lookup, percent with a cap, fixed with a minimum and free delivery', () => {
  assert.equal(findCoupon(' welcome10 ', settings.coupons).code, 'WELCOME10');
  assert.equal(findCoupon('', settings.coupons), null);
  assert.equal(findCoupon('NOPE', settings.coupons), null);
  const welcome = findCoupon('WELCOME10', settings.coupons);
  assert.equal(couponValue(welcome, 3000).discount, 300);
  assert.equal(couponValue(welcome, 30000).discount, 1000, 'capped at maxDiscount');
  const save = findCoupon('SAVE500', settings.coupons);
  assert.equal(couponValue(save, 3000).discount, 0);
  assert.equal(couponValue(save, 3000).error, 'Add Rs 1,000 more to use SAVE500.');
  assert.equal(couponValue(save, 4000).discount, 500);
  assert.equal(couponValue({ code: 'BIG', type: 'fixed', value: 900 }, 500).discount, 500, 'never more than the subtotal');
  assert.deepEqual(couponValue(findCoupon('FREESHIP', settings.coupons), 100), { discount: 0, freeShipping: true, error: null });
  assert.deepEqual(couponValue(null, 100), { discount: 0, freeShipping: false, error: null });
});

test('shippingFee by zone with free delivery over the threshold', () => {
  const shipping = settings.shipping;
  assert.equal(shippingFee({ amount: 1000, zone: 'metro', shipping }), 150);
  assert.equal(shippingFee({ amount: 1000, zone: 'major', shipping }), 200);
  assert.equal(shippingFee({ amount: 1000, zone: 'other', shipping }), 250);
  assert.equal(shippingFee({ amount: 1000, zone: 'mars', shipping }), 250);
  assert.equal(shippingFee({ amount: 5000, zone: 'other', shipping }), 0);
  assert.equal(shippingFee({ amount: 1000, zone: 'other', shipping, freeShipping: true }), 0);
  assert.equal(shippingFee({ amount: 0, zone: 'other', shipping }), 0);
});

test('paymentAllowed blocks cash on delivery above its limit', () => {
  const cod = settings.payments.find((p) => p.id === 'cod');
  const bank = settings.payments.find((p) => p.id === 'bank');
  assert.equal(paymentAllowed(cod, 50000), true);
  assert.equal(paymentAllowed(cod, 50001), false);
  assert.equal(paymentAllowed(bank, 900000), true);
  assert.equal(paymentAllowed(null, 10), false);
});

test('cartTotals for a small order in a metro city paid by cash on delivery', () => {
  const { cart } = addItem(emptyCart(), { productId: 'k1', sku: 'K1-M', qty: 1 });
  const totals = cartTotals(linesFor(cart), settings, { zone: 'metro', paymentId: 'cod' });
  assert.deepEqual(
    [totals.count, totals.subtotal, totals.savings, totals.discount, totals.shipping, totals.paymentFee, totals.total],
    [1, 3000, 1000, 0, 150, 50, 3200],
  );
  assert.equal(totals.shippingKnown, true);
  assert.equal(totals.freeShippingRemaining, 2000);
});

test('cartTotals leaves delivery out until a city is chosen', () => {
  const { cart } = addItem(emptyCart(), { productId: 'm1', sku: 'M1', qty: 2 });
  const totals = cartTotals(linesFor(cart), settings);
  assert.equal(totals.shippingKnown, false);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.total, 1980);
});

test('cartTotals applies coupons before the free delivery threshold', () => {
  const { cart } = addItem(emptyCart(), { productId: 'k1', sku: 'K1-M', qty: 2 });
  const plain = cartTotals(linesFor(cart), settings, { zone: 'other' });
  assert.deepEqual([plain.subtotal, plain.shipping, plain.total], [6000, 0, 6000]);
  const withCoupon = cartTotals(linesFor(cart), settings, { couponCode: 'welcome10', zone: 'other' });
  assert.equal(withCoupon.coupon.code, 'WELCOME10');
  assert.deepEqual([withCoupon.discount, withCoupon.shipping, withCoupon.total], [600, 0, 5400]);
  const save = cartTotals(linesFor(cart), settings, { couponCode: 'SAVE500', zone: 'other' });
  assert.deepEqual([save.discount, save.shipping, save.total, save.freeShippingRemaining], [500, 0, 5500, 0]);
  const bad = cartTotals(linesFor(cart), settings, { couponCode: 'BOGUS', zone: 'metro' });
  assert.equal(bad.coupon, null);
  assert.equal(bad.couponError, 'This code is not valid.');
  const free = cartTotals(resolveLines(addItem(emptyCart(), { productId: 'm1', sku: 'M1' }).cart, products).lines, settings, { couponCode: 'FREESHIP' });
  assert.deepEqual([free.shipping, free.shippingKnown, free.total, free.freeShippingRemaining], [0, true, 990, 0]);
});

test('cartTotals for an empty cart is all zeros', () => {
  const totals = cartTotals([], settings, { zone: 'metro', paymentId: 'cod' });
  assert.deepEqual([totals.count, totals.subtotal, totals.shipping, totals.paymentFee, totals.total], [0, 0, 0, 0, 0]);
});
