import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  normalizeMobile, formatMobile, isEmail, isPostalCode, findCity, validateCheckout, orderNumber, deliveryEstimate,
  buildOrder, orderMessage,
} from '../assets/js/lib/checkout.js';
import { addItem, emptyCart, resolveLines, cartTotals } from '../assets/js/lib/cart.js';

const settings = JSON.parse(readFileSync(new URL('../data/store.json', import.meta.url), 'utf8'));
const { cities } = JSON.parse(readFileSync(new URL('../data/cities.json', import.meta.url), 'utf8'));
const context = { cities, payments: settings.payments, total: 3000 };

const good = {
  name: 'Ayesha Khan',
  phone: '0300 1234567',
  email: '',
  address: 'House 12, Street 4, Gulshan-e-Iqbal Block 7',
  city: 'Karachi',
  postal: '75300',
  payment: 'cod',
  notes: '',
};

test('normalizeMobile accepts the common Pakistani formats', () => {
  for (const input of ['03001234567', '0300 1234567', '0300-1234567', '+92 300 1234567', '923001234567', '0092 300 1234567', '3001234567', '(0300) 123-4567', '+92 0300 1234567', '+92-0300-1234567', '0092 0300 1234567', '9203001234567']) {
    assert.equal(normalizeMobile(input), '03001234567', input);
  }
  for (const input of ['', null, '0300123456', '030012345678', '02134567890', '+1 300 1234567', 'abc', '0300 12345x7', '92300123456', '+92 00 300 1234567', '+92 0300 123456', '+92 02134567890']) {
    assert.equal(normalizeMobile(input), null, String(input));
  }
  assert.equal(formatMobile('+923331234567'), '0333 1234567');
  assert.equal(formatMobile('nope'), 'nope');
});

test('email, postal code and city helpers', () => {
  assert.equal(isEmail('ayesha@example.com'), true);
  assert.equal(isEmail('ayesha@example'), false);
  assert.equal(isEmail('a b@example.com'), false);
  assert.equal(isPostalCode('75500'), true);
  assert.equal(isPostalCode('7550'), false);
  assert.equal(isPostalCode('75500a'), false);
  assert.equal(findCity(' karachi ', cities).zone, 'metro');
  assert.equal(findCity('Multan', cities).zone, 'major');
  assert.equal(findCity('Atlantis', cities), null);
  assert.equal(findCity('', cities), null);
});

test('a complete form has no errors', () => {
  assert.deepEqual(validateCheckout(good, context), {});
  assert.deepEqual(validateCheckout({ ...good, email: 'ayesha@example.com', postal: '' }, context), {});
});

test('every field reports a helpful message', () => {
  const errors = validateCheckout({ name: '', phone: '', address: '', city: '', payment: '' }, context);
  assert.deepEqual(Object.keys(errors).sort(), ['address', 'city', 'name', 'payment', 'phone']);
  const more = validateCheckout({
    ...good, name: 'Al', phone: '12345', email: 'bad@', address: 'short', city: 'Atlantis', postal: '123', notes: 'x'.repeat(301),
  }, context);
  assert.deepEqual(Object.keys(more).sort(), ['address', 'city', 'email', 'name', 'notes', 'phone', 'postal']);
  assert.match(more.phone, /0300 1234567/);
  assert.equal(validateCheckout({ ...good, name: 'R2D2 Khan' }, context).name, 'Name should not contain numbers.');
  assert.ok(validateCheckout({ ...good, name: 'x'.repeat(61) }, context).name);
  assert.ok(validateCheckout({ ...good, address: 'x'.repeat(201) }, context).address);
});

test('cash on delivery is refused above its limit', () => {
  const errors = validateCheckout(good, { ...context, total: 60000 });
  assert.equal(errors.payment, 'Cash on delivery is available for orders up to Rs 50,000. Choose another method.');
  assert.deepEqual(validateCheckout({ ...good, payment: 'bank' }, { ...context, total: 60000 }), {});
});

test('orderNumber and delivery estimates', () => {
  assert.equal(orderNumber(new Date(2026, 11, 16), () => 0), 'SS-261216-1000');
  assert.equal(orderNumber(new Date(2027, 0, 5), () => 0.99999), 'SS-270105-9999');
  assert.match(orderNumber(), /^SS-\d{6}-\d{4}$/);
  assert.equal(deliveryEstimate('metro', settings.shipping), '1-2 working days');
  assert.equal(deliveryEstimate('nowhere', settings.shipping), '3-5 working days');
});

test('buildOrder copies plain values and drops sold-out lines', () => {
  const products = [
    { id: 'k1', name: 'Cotton Kurta', price: 3000, variants: [{ sku: 'K1-M', color: 'White', size: 'M', stock: 3 }, { sku: 'K1-L', color: 'White', size: 'L', stock: 0 }] },
  ];
  let { cart } = addItem(emptyCart(), { productId: 'k1', sku: 'K1-M', qty: 2 });
  cart = { ...cart, items: [...cart.items, { key: 'k1::K1-L', productId: 'k1', sku: 'K1-L', qty: 1 }] };
  const { lines } = resolveLines(cart, products);
  const city = findCity('Lahore', cities);
  const totals = cartTotals(lines, settings, { zone: city.zone, paymentId: 'cod' });
  const order = buildOrder({
    lines, totals, city, settings,
    values: { ...good, city: 'Lahore', phone: '+92 300 1234567', notes: '  Call before coming ' },
    now: new Date(Date.UTC(2026, 11, 16, 9, 30)),
    random: () => 0.5,
  });
  assert.equal(order.number, 'SS-261216-5500');
  assert.equal(order.placedAt, '2026-12-16T09:30:00.000Z');
  assert.deepEqual(order.customer, { name: 'Ayesha Khan', phone: '03001234567', email: null });
  assert.deepEqual(order.address, { line: good.address, city: 'Lahore', province: 'PB', postal: '75300' });
  assert.equal(order.notes, 'Call before coming');
  assert.deepEqual(order.payment, { id: 'cod', label: 'Cash on delivery' });
  assert.equal(order.delivery, '1-2 working days');
  assert.deepEqual(order.lines, [{ productId: 'k1', sku: 'K1-M', name: 'Cotton Kurta', color: 'White', size: 'M', qty: 2, unitPrice: 3000, lineTotal: 6000 }]);
  assert.deepEqual(order.totals, { subtotal: 6000, discount: 0, coupon: null, shipping: 0, paymentFee: 50, total: 6050 });
  const message = orderMessage(order, 'Sitara Store');
  assert.equal(message, [
    'Assalam o Alaikum Sitara Store, I placed order SS-261216-5500.',
    '- 2 x Cotton Kurta (White, M): Rs 6,000',
    'Total: Rs 6,050 (Cash on delivery)',
    `Deliver to: Ayesha Khan, ${good.address}, Lahore`,
  ].join('\n'));
});
