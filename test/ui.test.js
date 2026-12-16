import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, icon, productUrl, categoryUrl, priceHtml, ratingHtml, newestDate, isNew, productCard } from '../assets/js/ui.js';

const base = {
  id: 'x1', name: 'Kurta <b>"Deluxe"</b>', category: 'men', art: 'kurta', price: 3000, rating: 4.5, reviews: 12, added: '2026-12-01',
  colors: [{ name: 'White', hex: '#f2f1ec' }, { name: 'Navy', hex: '#22305a' }], sizes: ['M'],
  variants: [{ sku: 'X1-W-M', color: 'White', size: 'M', stock: 0 }, { sku: 'X1-N-M', color: 'Navy', size: 'M', stock: 4 }],
};

test('escapeHtml, icons and URLs', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.match(icon('cart'), /<use href="assets\/img\/icons\.svg#i-cart"><\/use>/);
  assert.match(icon('cart'), /aria-hidden="true"/);
  assert.equal(productUrl(base), 'product.html?id=x1');
  assert.equal(productUrl(base, { color: 'Sky blue', size: '6 x 9 ft' }), 'product.html?id=x1&color=Sky+blue&size=6+x+9+ft');
  assert.equal(categoryUrl('home'), 'category.html?c=home');
});

test('priceHtml shows sale prices with words for screen readers', () => {
  assert.equal(priceHtml(2500), '<span class="price"><span class="">Rs 2,500</span></span>');
  const sale = priceHtml(2500, 3000, { from: true });
  assert.match(sale, /From Rs 2,500/);
  assert.match(sale, /<span class="visually-hidden">, was<\/span> <s class="was">Rs 3,000<\/s>/);
  assert.doesNotMatch(priceHtml(2500, 2000), /was/);
});

test('ratingHtml exposes the rating as text', () => {
  const html = ratingHtml(4.6, 214);
  assert.match(html, /style="--rating: 4.6"/);
  assert.match(html, /Rated 4.6 out of 5/);
});

test('"New" is measured from the newest product, so the demo never goes stale', () => {
  const products = [{ added: '2026-01-01' }, { added: '2026-12-14' }, { added: '2026-11-30' }];
  assert.equal(newestDate(products), '2026-12-14');
  assert.equal(newestDate([]), '');
  assert.equal(isNew({ added: '2026-11-30' }, '2026-12-14'), true);
  assert.equal(isNew({ added: '2026-11-01' }, '2026-12-14'), false);
  assert.equal(isNew({ added: '2026-11-30' }, ''), false);
});

test('productCard escapes text, uses the first in-stock colour and shows badges', () => {
  const card = productCard({ ...base, compareAt: 4000 }, { uid: 'u1', newest: '2026-12-10' });
  assert.match(card, /Kurta &lt;b&gt;&quot;Deluxe&quot;&lt;\/b&gt;/);
  assert.doesNotMatch(card, /<b>/);
  assert.match(card, /href="product\.html\?id=x1"/);
  assert.match(card, /-25%/);
  assert.match(card, /badge-new/);
  assert.match(card, /Colours: White, Navy/);
  assert.match(card, /id="c-u1-p"/, 'svg ids use the uid');
  assert.match(card, /#22305a/, 'art drawn in the in-stock colour');
  const soldOut = productCard({ ...base, variants: base.variants.map((v) => ({ ...v, stock: 0 })) }, { newest: '2026-12-10' });
  assert.match(soldOut, /is-soldout/);
  assert.match(soldOut, /Sold out/);
  assert.doesNotMatch(soldOut, /badge-new/);
  assert.match(productCard(base, { heading: 'h2' }), /<h2><a /);
});
