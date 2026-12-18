// Checkout rules for Pakistani addresses and phone numbers, and the order
// record saved after "Place order". Pure functions with no DOM access.

import { formatPKR } from './money.js';

/**
 * Normalises a Pakistani mobile number to 03XXXXXXXXX.
 * Accepts 0300 1234567, 0300-1234567, +92 300 1234567, 923001234567,
 * 0092 300 1234567 and 3001234567, and the country code followed by the
 * trunk 0 that many people type (+92 0300 1234567, 0092 0300 1234567).
 * Returns null for anything else.
 */
export function normalizeMobile(input) {
  let digits = String(input ?? '').replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('0092')) digits = digits.slice(4);
  else if (digits.startsWith('92') && digits.length >= 12) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return /^3\d{9}$/.test(digits) ? `0${digits}` : null;
}

/** "03001234567" -> "0300 1234567" */
export function formatMobile(mobile) {
  const normal = normalizeMobile(mobile);
  return normal ? `${normal.slice(0, 4)} ${normal.slice(4)}` : String(mobile ?? '');
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value ?? '').trim());
}

/** Pakistani postal codes are five digits. */
export function isPostalCode(value) {
  return /^\d{5}$/.test(String(value ?? '').trim());
}

export function findCity(name, cities) {
  const wanted = String(name ?? '').trim().toLowerCase();
  if (!wanted) return null;
  return cities.find((c) => c.name.toLowerCase() === wanted) || null;
}

export const LIMITS = { name: 60, address: 200, notes: 300 };

/**
 * Validates checkout fields. Returns an object of field -> message; an empty
 * object means the form is fine.
 * values: { name, phone, email, address, city, postal, payment, notes }
 * context: { cities, payments, total } where total is the order total, used to
 * check the cash on delivery limit.
 */
export function validateCheckout(values, { cities = [], payments = [], total = 0 } = {}) {
  const errors = {};
  const name = String(values.name ?? '').trim();
  const address = String(values.address ?? '').trim();
  const email = String(values.email ?? '').trim();
  const postal = String(values.postal ?? '').trim();
  const notes = String(values.notes ?? '');

  if (!name) errors.name = 'Enter your full name.';
  else if (name.length < 3) errors.name = 'Name looks too short.';
  else if (name.length > LIMITS.name) errors.name = `Keep the name under ${LIMITS.name} characters.`;
  else if (/\d/.test(name)) errors.name = 'Name should not contain numbers.';

  if (!String(values.phone ?? '').trim()) errors.phone = 'Enter a mobile number so the rider can call you.';
  else if (!normalizeMobile(values.phone)) errors.phone = 'Enter a Pakistani mobile number, for example 0300 1234567.';

  if (email && !isEmail(email)) errors.email = 'Enter a valid email address, or leave it empty.';

  if (!address) errors.address = 'Enter your street address.';
  else if (address.length < 10) errors.address = 'Add house number, street and area so the rider can find you.';
  else if (address.length > LIMITS.address) errors.address = `Keep the address under ${LIMITS.address} characters.`;

  if (!String(values.city ?? '').trim()) errors.city = 'Choose your city.';
  else if (!findCity(values.city, cities)) errors.city = 'Choose a city from the list.';

  if (postal && !isPostalCode(postal)) errors.postal = 'Postal codes have 5 digits, for example 75500.';

  const payment = payments.find((p) => p.id === values.payment);
  if (!payment) errors.payment = 'Choose a payment method.';
  else if (payment.maxOrder && total > payment.maxOrder) errors.payment = `${payment.label} is available for orders up to ${formatPKR(payment.maxOrder)}. Choose another method.`;

  if (notes.length > LIMITS.notes) errors.notes = `Keep notes under ${LIMITS.notes} characters.`;
  return errors;
}

/** Order number such as SS-261216-4821: prefix, yymmdd, four digits. */
export function orderNumber(date = new Date(), random = Math.random, prefix = 'SS') {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${pad(date.getFullYear() % 100)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const tail = String(Math.floor(random() * 9000) + 1000);
  return `${prefix}-${stamp}-${tail}`;
}

/** Delivery estimate label: "1-2 working days". */
export function deliveryEstimate(zone, shipping) {
  const rule = shipping.zones?.[zone];
  return rule ? `${rule.days} working days` : '3-5 working days';
}

/**
 * The order record kept in localStorage and shown on the success page.
 * Only plain values are copied, so later catalogue changes do not alter it.
 */
export function buildOrder({ lines, totals, values, city, settings, now = new Date(), random = Math.random }) {
  const payment = settings.payments.find((p) => p.id === values.payment);
  return {
    number: orderNumber(now, random),
    placedAt: now.toISOString(),
    customer: {
      name: String(values.name).trim(),
      phone: normalizeMobile(values.phone),
      email: String(values.email ?? '').trim() || null,
    },
    address: {
      line: String(values.address).trim(),
      city: city.name,
      province: city.province,
      postal: String(values.postal ?? '').trim() || null,
    },
    notes: String(values.notes ?? '').trim() || null,
    payment: { id: payment.id, label: payment.label },
    delivery: deliveryEstimate(city.zone, settings.shipping),
    lines: lines.filter((line) => line.qty > 0).map((line) => ({
      productId: line.product.id,
      sku: line.variant.sku,
      name: line.product.name,
      color: line.variant.color,
      size: line.variant.size ?? null,
      qty: line.qty,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
    })),
    totals: {
      subtotal: totals.subtotal,
      discount: totals.discount,
      coupon: totals.coupon ? totals.coupon.code : null,
      shipping: totals.shipping,
      paymentFee: totals.paymentFee,
      total: totals.total,
    },
  };
}

/** Plain-text order summary, used for the "Send on WhatsApp" link on the success page. */
export function orderMessage(order, storeName) {
  const rows = order.lines.map((l) => `- ${l.qty} x ${l.name} (${[l.color, l.size].filter(Boolean).join(', ')}): ${formatPKR(l.lineTotal)}`);
  return [
    `Assalam o Alaikum ${storeName}, I placed order ${order.number}.`,
    ...rows,
    `Total: ${formatPKR(order.totals.total)} (${order.payment.label})`,
    `Deliver to: ${order.customer.name}, ${order.address.line}, ${order.address.city}`,
  ].join('\n');
}
