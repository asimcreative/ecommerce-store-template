import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatPKR, groupDigits, percentOff, toRupees } from '../assets/js/lib/money.js';
import {
  normalize, variantPrice, variantCompareAt, priceRange, totalStock, isInStock, isOnSale, findVariant,
  defaultVariant, sizesForColor, colorHasStock, compareSizes, filterProducts, sortProducts, facets, paginate,
  relatedProducts, variantKey,
} from '../assets/js/lib/catalog.js';
import { parseFilters, serializeFilters, activeFilterCount } from '../assets/js/lib/url-state.js';

const products = JSON.parse(readFileSync(new URL('../data/products.json', import.meta.url), 'utf8'));
const categories = JSON.parse(readFileSync(new URL('../data/categories.json', import.meta.url), 'utf8'));

const kurta = {
  id: 'k1', name: 'Cotton Kurta', category: 'men', price: 3000, compareAt: 4000, rating: 4.5, reviews: 10, added: '2026-01-02', featured: false,
  description: 'Soft cotton', colors: [{ name: 'White', hex: '#fff' }, { name: 'Navy', hex: '#000080' }], sizes: ['M', 'L'],
  variants: [
    { sku: 'K1-WHITE-M', color: 'White', size: 'M', stock: 0 },
    { sku: 'K1-WHITE-L', color: 'White', size: 'L', stock: 3 },
    { sku: 'K1-NAVY-M', color: 'Navy', size: 'M', stock: 2 },
    { sku: 'K1-NAVY-L', color: 'Navy', size: 'L', stock: 0, price: 3500 },
  ],
};
const lamp = {
  id: 'l1', name: 'Brass Lamp', category: 'home', price: 7000, rating: 4.9, reviews: 3, added: '2026-03-01', featured: true,
  description: 'Warm light', colors: [{ name: 'Gold', hex: '#c90' }], sizes: [], variants: [{ sku: 'L1-GOLD', color: 'Gold', stock: 0 }],
};
const mug = {
  id: 'm1', name: 'Blue Mug', category: 'home', price: 900, rating: 4.9, reviews: 40, added: '2026-02-01', featured: false,
  description: 'Café style mug', colors: [{ name: 'Blue', hex: '#00f' }], sizes: [], variants: [{ sku: 'M1-BLUE', color: 'Blue', stock: 5 }],
};

test('formatPKR groups thousands and handles negatives and junk', () => {
  assert.equal(formatPKR(0), 'Rs 0');
  assert.equal(formatPKR(999), 'Rs 999');
  assert.equal(formatPKR(1250), 'Rs 1,250');
  assert.equal(formatPKR(1250000), 'Rs 1,250,000');
  assert.equal(formatPKR(-500), '-Rs 500');
  assert.equal(formatPKR(12499.6), 'Rs 12,500');
  assert.equal(formatPKR('abc'), 'Rs 0');
  assert.equal(formatPKR(2500, { symbol: 'PKR' }), 'PKR 2,500');
  assert.equal(groupDigits(1000), '1,000');
});

test('percentOff and toRupees', () => {
  assert.equal(percentOff(5990, 7490), 20);
  assert.equal(percentOff(100, 100), 0);
  assert.equal(percentOff(100, null), 0);
  assert.equal(percentOff(200, 100), 0);
  assert.equal(toRupees(-0.2), 0);
  assert.ok(Object.is(toRupees(-0.2), 0));
  assert.equal(toRupees(10.5), 11);
});

test('variant prices, compare-at and ranges', () => {
  const navyL = findVariant(kurta, { color: 'Navy', size: 'L' });
  assert.equal(variantPrice(kurta, navyL), 3500);
  assert.equal(variantPrice(kurta, findVariant(kurta, { color: 'Navy', size: 'M' })), 3000);
  assert.equal(variantCompareAt(kurta, navyL), 4500);
  assert.equal(variantCompareAt(mug, mug.variants[0]), null);
  assert.deepEqual(priceRange(kurta), { min: 3000, max: 3500 });
  assert.equal(variantKey('k1', 'K1-NAVY-M'), 'k1::K1-NAVY-M');
});

test('stock helpers', () => {
  assert.equal(totalStock(kurta), 5);
  assert.equal(isInStock(kurta), true);
  assert.equal(isInStock(lamp), false);
  assert.equal(isOnSale(kurta), true);
  assert.equal(isOnSale(mug), false);
  assert.equal(defaultVariant(kurta).sku, 'K1-WHITE-L');
  assert.equal(defaultVariant(lamp).sku, 'L1-GOLD');
  assert.equal(findVariant(lamp, { color: 'Gold' }).sku, 'L1-GOLD');
  assert.equal(findVariant(kurta, { color: 'Pink', size: 'M' }), null);
  assert.deepEqual(sizesForColor(kurta, 'White'), [
    { size: 'M', stock: 0, available: false },
    { size: 'L', stock: 3, available: true },
  ]);
  assert.equal(colorHasStock(kurta, 'Navy'), true);
  assert.equal(colorHasStock(lamp, 'Gold'), false);
});

test('compareSizes orders letter, bed and numeric sizes', () => {
  assert.deepEqual(['XL', 'S', 'XXL', 'M', 'XS'].sort(compareSizes), ['XS', 'S', 'M', 'XL', 'XXL']);
  assert.deepEqual(['42', '40', '41'].sort(compareSizes), ['40', '41', '42']);
  assert.deepEqual(['King', 'Single', 'Double'].sort(compareSizes), ['Single', 'Double', 'King']);
  assert.deepEqual(['6 x 9 ft', '4 x 6 ft', '5 x 8 ft'].sort(compareSizes), ['4 x 6 ft', '5 x 8 ft', '6 x 9 ft']);
});

test('filterProducts by category, search, price, size, colour, stock and sale', () => {
  const all = [kurta, lamp, mug];
  assert.deepEqual(filterProducts(all, { category: 'home' }).map((p) => p.id), ['l1', 'm1']);
  assert.deepEqual(filterProducts(all, { q: 'cafe' }).map((p) => p.id), ['m1'], 'accent insensitive');
  assert.deepEqual(filterProducts(all, { q: 'COTTON navy' }).map((p) => p.id), ['k1'], 'all words, colours included');
  assert.deepEqual(filterProducts(all, { q: 'cotton lamp' }), []);
  assert.deepEqual(filterProducts(all, { min: 1000, max: 5000 }).map((p) => p.id), ['k1']);
  assert.deepEqual(filterProducts(all, { sizes: ['L'] }).map((p) => p.id), ['k1']);
  assert.deepEqual(filterProducts(all, { colors: ['blue', 'Gold'] }).map((p) => p.id), ['l1', 'm1']);
  assert.deepEqual(filterProducts(all, { inStock: true }).map((p) => p.id), ['k1', 'm1']);
  assert.deepEqual(filterProducts(all, { onSale: true }).map((p) => p.id), ['k1']);
  assert.deepEqual(filterProducts(all, { q: 'men' }, [{ id: 'men', name: 'Menswear' }]).map((p) => p.id), ['k1']);
  assert.equal(filterProducts(all, {}).length, 3);
});

test('filterProducts with "in stock" looks at the chosen size and colour', () => {
  // The white kurta is sold out in M, but the navy one is not.
  const ids = (filters) => filterProducts([kurta, lamp, mug], { inStock: true, ...filters }).map((p) => p.id);
  assert.deepEqual(ids({ sizes: ['M'], colors: ['white'] }), [], 'white M is sold out');
  assert.deepEqual(ids({ sizes: ['M'], colors: ['navy'] }), ['k1']);
  assert.deepEqual(ids({ sizes: ['M', 'L'], colors: ['white'] }), ['k1'], 'white L is in stock');
  assert.deepEqual(ids({ sizes: ['M'] }), ['k1']);
  assert.deepEqual(filterProducts([kurta], { sizes: ['M'], colors: ['white'] }).map((p) => p.id), ['k1'], 'sold out variants are listed without the filter');
});

test('sortProducts is stable and does not change its input', () => {
  const all = [kurta, lamp, mug];
  assert.deepEqual(sortProducts(all, 'price-asc').map((p) => p.id), ['m1', 'k1', 'l1']);
  assert.deepEqual(sortProducts(all, 'price-desc').map((p) => p.id), ['l1', 'k1', 'm1']);
  assert.deepEqual(sortProducts(all, 'newest').map((p) => p.id), ['l1', 'm1', 'k1']);
  assert.deepEqual(sortProducts(all, 'rating').map((p) => p.id), ['m1', 'l1', 'k1']);
  assert.deepEqual(sortProducts(all, 'featured').map((p) => p.id), ['l1', 'm1', 'k1']);
  assert.deepEqual(sortProducts(all, 'unknown').map((p) => p.id), ['k1', 'l1', 'm1']);
  assert.deepEqual(all.map((p) => p.id), ['k1', 'l1', 'm1'], 'input untouched');
});

test('facets count sizes and colours and find the price range', () => {
  const f = facets([kurta, lamp, mug]);
  assert.deepEqual(f.sizes, [{ value: 'M', count: 1 }, { value: 'L', count: 1 }]);
  assert.equal(f.colors.length, 4);
  assert.deepEqual(f.price, { min: 900, max: 7000 });
  assert.deepEqual(facets([]).price, { min: 0, max: 0 });
});

test('paginate clamps pages and reports ranges', () => {
  const items = Array.from({ length: 25 }, (_, i) => i);
  assert.deepEqual(paginate(items, 1, 12).items, items.slice(0, 12));
  const last = paginate(items, 3, 12);
  assert.deepEqual([last.page, last.pages, last.start, last.end, last.items.length], [3, 3, 25, 25, 1]);
  assert.equal(paginate(items, 99, 12).page, 3);
  assert.equal(paginate(items, -1, 12).page, 1);
  assert.deepEqual(paginate([], 1, 12), { items: [], page: 1, pages: 1, total: 0, start: 0, end: 0 });
});

test('relatedProducts stays in the category and skips sold-out items', () => {
  const related = relatedProducts([kurta, lamp, mug], lamp);
  assert.deepEqual(related.map((p) => p.id), ['m1']);
});

test('URL state round-trips and ignores bad values', () => {
  const filters = parseFilters('?c=men&q=kurta&size=M,L&color=Navy&min=1000&max=5000&stock=1&sale=1&sort=price-asc&page=2');
  assert.deepEqual(filters, {
    category: 'men', q: 'kurta', sizes: ['M', 'L'], colors: ['Navy'], min: 1000, max: 5000, inStock: true, onSale: true, sort: 'price-asc', page: 2,
  });
  assert.equal(serializeFilters(filters), '?c=men&q=kurta&size=M,L&color=Navy&min=1000&max=5000&stock=1&sale=1&sort=price-asc&page=2');
  assert.equal(activeFilterCount(filters), 7);
  const bad = parseFilters('?sort=hack&page=-4&min=abc&max=');
  assert.equal(bad.sort, 'featured');
  assert.equal(bad.page, 1);
  assert.equal(bad.min, null);
  assert.equal(bad.max, null);
  assert.equal(serializeFilters(parseFilters('')), '');
  assert.equal(serializeFilters({ ...parseFilters(''), colors: ['Sky blue'] }), '?color=Sky+blue');
});

test('the demo catalogue works with these helpers', () => {
  for (const product of products) {
    assert.ok(categories.some((c) => c.id === product.category), `${product.id} category`);
    assert.ok(defaultVariant(product), `${product.id} has a variant`);
    for (const color of product.colors) {
      for (const size of product.sizes.length ? product.sizes : [undefined]) {
        assert.ok(findVariant(product, { color: color.name, size }), `${product.id} ${color.name} ${size}`);
      }
    }
  }
  assert.ok(products.some((p) => !isInStock(p)), 'one product is sold out to show that state');
  assert.equal(filterProducts(products, { category: 'women' }).length, 6);
  assert.ok(normalize('  Ajrak ') === 'ajrak');
});
