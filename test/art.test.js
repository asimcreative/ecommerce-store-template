import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { productArt, ART_TYPES, VIEWS, escapeXml, safeHex, mix, luminance, swatchStyle } from '../assets/js/lib/art.js';

const products = JSON.parse(readFileSync(new URL('../data/products.json', import.meta.url), 'utf8'));

test('colour helpers', () => {
  assert.equal(safeHex('#ABC'), '#aabbcc');
  assert.equal(safeHex('#1f7a7a'), '#1f7a7a');
  assert.equal(safeHex('red'), '#8a8d93');
  assert.equal(safeHex('#12345g'), '#8a8d93');
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#102030', '#102030', 0.3), '#102030');
  assert.ok(luminance('#ffffff') > 0.99);
  assert.ok(luminance('#000000') < 0.01);
  assert.equal(swatchStyle('javascript:alert(1)'), '--swatch: #8a8d93');
});

test('escapeXml escapes markup characters', () => {
  assert.equal(escapeXml('<b>"Tom" & \'Jerry\'</b>'), '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
  assert.equal(escapeXml(null), '');
});

test('every art type draws every view as one well-formed svg', () => {
  for (const art of ART_TYPES) {
    for (const view of VIEWS) {
      const svg = productArt({ art, color: '#7c2335', view, uid: `t-${art}-${view}` });
      assert.match(svg, /^<svg class="art" xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 400 500"/);
      assert.ok(svg.endsWith('</svg>'));
      assert.equal((svg.match(/<svg/g) || []).length, 1);
      assert.doesNotMatch(svg, /NaN|undefined/, `${art} ${view}`);
      const opened = (svg.match(/<g[\s>]/g) || []).length;
      const closed = (svg.match(/<\/g>/g) || []).length;
      assert.equal(opened, closed, `${art} ${view}: balanced groups`);
    }
  }
});

test('ids are prefixed with the uid so drawings can share a page', () => {
  const svg = productArt({ art: 'kurta', color: '#000', uid: 'card 7"><x' });
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['card7x-p', 'card7x-s', 'card7x-g']);
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), ref);
});

test('labels become an accessible name, unlabelled art is hidden', () => {
  const labelled = productArt({ art: 'mug', color: '#2a64a8', label: 'Mug <blue>' });
  assert.match(labelled, /role="img" aria-label="Mug &lt;blue&gt;"/);
  assert.match(labelled, /<title>Mug &lt;blue&gt;<\/title>/);
  assert.match(productArt({ art: 'mug', color: '#2a64a8' }), /aria-hidden="true"/);
});

test('unknown art types and colours fall back safely', () => {
  const svg = productArt({ art: 'spaceship', color: 'url(evil)' });
  assert.match(svg, /<rect x="100" y="120"/);
  assert.doesNotMatch(svg, /evil/);
});

test('every product in the demo data has art', () => {
  for (const product of products) assert.ok(ART_TYPES.includes(product.art), `${product.id}: ${product.art}`);
});

test('cover fills the box like object-fit: cover', () => {
  assert.match(productArt({ art: 'rug', color: '#7c2335', cover: true }), /viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice"/);
  assert.doesNotMatch(productArt({ art: 'rug', color: '#7c2335' }), /preserveAspectRatio/);
});
