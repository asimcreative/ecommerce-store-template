// Money helpers. Every amount in the store is a whole number of Pakistani
// rupees, so there is no floating point drift in carts and totals.

/**
 * Groups digits with commas: 1250 -> "1,250", 1250000 -> "1,250,000".
 * Works the same in every browser and in Node, unlike some Intl locales.
 */
export function groupDigits(value) {
  const whole = Math.round(Math.abs(Number(value) || 0));
  return String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formats rupees for display: formatPKR(12500) -> "Rs 12,500".
 * Negative amounts (discounts) get a leading minus sign: "-Rs 500".
 */
export function formatPKR(value, { symbol = 'Rs' } = {}) {
  const amount = Math.round(Number(value) || 0);
  const sign = amount < 0 ? '-' : '';
  return `${sign}${symbol} ${groupDigits(amount)}`;
}

/** Whole-number percentage saved between a compare-at price and a sale price. */
export function percentOff(price, compareAt) {
  if (!compareAt || compareAt <= price || price < 0) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

/** Rounds a number to whole rupees, never returning -0. */
export function toRupees(value) {
  const rounded = Math.round(Number(value) || 0);
  return rounded === 0 ? 0 : rounded;
}
