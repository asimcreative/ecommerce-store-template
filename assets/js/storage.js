// Cart and order persistence in localStorage. If storage is blocked (private
// mode, strict privacy settings) everything still works for the current page
// using an in-memory copy.

import { emptyCart, normalizeCart } from './lib/cart.js';

const CART_KEY = 'sitara-cart';
const ORDERS_KEY = 'sitara-orders';
const KEEP_ORDERS = 5;
const memory = new Map();

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? memory.get(key) ?? null : JSON.parse(raw);
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key, value) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota or privacy errors: the in-memory copy is used instead.
  }
}

export function readCart() {
  return normalizeCart(read(CART_KEY));
}

/** Saves the cart and tells the page (header badge, open cart page) about it. */
export function writeCart(cart) {
  write(CART_KEY, cart);
  window.dispatchEvent(new CustomEvent('cart:change', { detail: cart }));
}

export function clearCart() {
  writeCart(emptyCart());
}

export function saveOrder(order) {
  const orders = (read(ORDERS_KEY) || []).filter((o) => o && o.number !== order.number);
  write(ORDERS_KEY, [order, ...orders].slice(0, KEEP_ORDERS));
}

export function readOrder(number) {
  const orders = read(ORDERS_KEY) || [];
  return (number ? orders.find((o) => o && o.number === number) : orders[0]) || null;
}

// Keep other open tabs in sync.
window.addEventListener('storage', (event) => {
  if (event.key === CART_KEY) window.dispatchEvent(new CustomEvent('cart:change', { detail: readCart() }));
});
