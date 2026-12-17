// Checks across the whole site: links and assets resolve, nothing is loaded
// from another origin, every page has the basics, forms are labelled, the
// header is the same everywhere and the demo data is consistent. Runs offline.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');
const json = (file) => JSON.parse(read(file));

function walk(dir, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (['node_modules', '.git'].includes(name)) continue;
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) walk(path, out);
    else out.push(path.replace(/\\/g, '/'));
  }
  return out;
}

const files = walk('.').map((f) => f.replace(/^\.\//, ''));
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const cssFiles = files.filter((f) => f.endsWith('.css'));
const jsFiles = files.filter((f) => f.startsWith('assets/js/') && f.endsWith('.js'));
const shellPages = ['index.html', 'category.html', 'product.html', 'cart.html', 'checkout.html', 'success.html'];
const iconIds = new Set([...read('assets/img/icons.svg').matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
const idsIn = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const attrValues = (html, attr) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, 'g'))].map((m) => m[1]);

const products = json('data/products.json');
const categories = json('data/categories.json');
const store = json('data/store.json');
const { provinces, cities } = json('data/cities.json');

test('the site has the expected pages and preview files', () => {
  for (const page of [...shellPages, '404.html']) assert.ok(htmlFiles.includes(page), `${page} exists`);
  assert.ok(files.includes('.nojekyll'), '.nojekyll for GitHub Pages');
});

test('every local href and src resolves to a file, id or icon', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const ids = idsIn(html);
    for (const url of [...attrValues(html, 'href'), ...attrValues(html, 'src')]) {
      if (/^(https?:|mailto:|data:)/.test(url)) continue;
      const [pathPart, hash] = url.split('#');
      const path = pathPart.split('?')[0];
      if (!path) {
        if (hash && !ids.has(hash)) problems.push(`${file}: #${hash} has no matching id`);
        continue;
      }
      const target = join(dirname(file), path).replace(/\\/g, '/');
      if (!existsSync(join(root, target))) {
        problems.push(`${file}: ${url} does not exist`);
        continue;
      }
      if (hash && target.endsWith('.svg') && !iconIds.has(hash)) problems.push(`${file}: icon ${hash} is missing`);
    }
  }
  assert.deepEqual(problems, []);
});

test('links to categories and products point at real data', () => {
  const categoryIds = new Set(categories.map((c) => c.id));
  const productIds = new Set(products.map((p) => p.id));
  for (const file of htmlFiles) {
    const html = read(file);
    for (const [, id] of html.matchAll(/category\.html\?c=([a-z-]+)/g)) assert.ok(categoryIds.has(id), `${file}: category ${id}`);
    for (const [, id] of html.matchAll(/data-(?:hero|tile)-art="([^"]+)"/g)) assert.ok(productIds.has(id), `${file}: product ${id}`);
  }
});

test('scripts only use icons, data files and modules that exist', () => {
  const problems = [];
  for (const file of jsFiles) {
    const js = read(file);
    for (const [, name] of js.matchAll(/icon\('([a-z-]+)'/g)) {
      if (!iconIds.has(`i-${name}`)) problems.push(`${file}: icon "${name}" is missing`);
    }
    for (const [, name] of js.matchAll(/icons\.svg#i-([a-z-]+)/g)) {
      if (!iconIds.has(`i-${name}`)) problems.push(`${file}: icon "${name}" is missing`);
    }
    for (const [, list] of js.matchAll(/load(?:JSON|All)\(\[?([^)\]]*)\]?\)/g)) {
      for (const [, name] of list.matchAll(/'([a-z-]+)'/g)) {
        if (!existsSync(join(root, 'data', `${name}.json`))) problems.push(`${file}: data/${name}.json is missing`);
      }
    }
    for (const [, spec] of js.matchAll(/from '(\.[^']+)'/g)) {
      if (!existsSync(join(root, dirname(file), spec))) problems.push(`${file}: import ${spec} does not exist`);
    }
  }
  for (const file of shellPages) {
    for (const [, src] of read(file).matchAll(/<script[^>]*src="([^"]+)"/g)) assert.ok(existsSync(join(root, src)), `${file}: ${src}`);
  }
  assert.deepEqual(problems, []);
});

test('nothing is loaded from another origin', () => {
  const problems = [];
  const allowedMeta = /<(?:link rel="canonical"|meta property="og:(?:url|image)")[^>]*>/g;
  for (const file of htmlFiles) {
    const html = read(file).replace(allowedMeta, '');
    for (const tag of html.match(/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*>/g) || []) {
      if (/\s(?:src|href|data)="(?:https?:)?\/\//.test(tag)) problems.push(`${file}: ${tag}`);
    }
    for (const [, url] of html.matchAll(/url\(\s*['"]?((?:https?:)?\/\/[^'")]+)/g)) problems.push(`${file}: css url ${url}`);
  }
  for (const file of cssFiles) {
    const css = read(file);
    if (/@import/.test(css)) problems.push(`${file}: @import`);
    for (const [, url] of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) {
      if (!url.startsWith('data:') && !url.startsWith('#')) problems.push(`${file}: url(${url})`);
    }
  }
  for (const file of jsFiles) {
    const js = read(file);
    if (/(fetch|import)\(\s*['"`](?:https?:)?\/\//.test(js) || /from\s+['"](?:https?:)?\/\//.test(js)) problems.push(`${file}: remote request`);
  }
  assert.deepEqual(problems, []);
});

test('absolute links only point to the author site, the repository, the demo and WhatsApp', () => {
  const allowed = [
    /^https:\/\/www\.asimsaleem\.dev\/?$/,
    /^https:\/\/github\.com\/asimcreative\/ecommerce-store-template\/?$/,
    /^https:\/\/asimcreative\.github\.io\/ecommerce-store-template\//,
    /^https:\/\/wa\.me\/923000000000$/,
    /^https:\/\/schema\.org$/,
    /^https:\/\/github\.com\/asimcreative$/,
    /^https:\/\/www\.linkedin\.com\/in\/asimcreative$/,
    /^https:\/\/opensource\.org\/licenses\/MIT$/,
    /^http:\/\/www\.w3\.org\/2000\/svg/,
  ];
  for (const file of htmlFiles) {
    for (const url of read(file).replace(/data:image\/svg\+xml,[^"]+/g, '').match(/https?:\/\/[^\s"'<>)]+/g) || []) {
      assert.ok(allowed.some((re) => re.test(url)), `${file}: unexpected absolute URL ${url}`);
    }
  }
});

test('every page has the basics and the credit link', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    assert.match(html, /<html lang="en">/, `${file}: lang`);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, `${file}: viewport`);
    assert.match(html, /<title>[^<]{5,70}<\/title>/, `${file}: title`);
    assert.match(html, /<meta name="description" content="[^"]{50,160}">/, `${file}: description`);
    assert.match(html, /<meta name="color-scheme" content="light dark">/, `${file}: color scheme`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: exactly one h1`);
    assert.equal((html.match(/<main[\s>]/g) || []).length, 1, `${file}: one main`);
    assert.match(html, /Built by <a href="https:\/\/www\.asimsaleem\.dev">Asim Saleem<\/a>/, `${file}: credit`);
    assert.match(html, /href="https:\/\/github\.com\/asimcreative\/ecommerce-store-template"/, `${file}: repository link`);
  }
  for (const file of shellPages) {
    const html = read(file);
    assert.match(html, /<a class="skip-link" href="#main">/, `${file}: skip link`);
    assert.match(html, /<main id="main">/, `${file}: main target`);
    assert.match(html, /<script src="assets\/js\/theme-init\.js"><\/script>/, `${file}: theme script in head`);
  }
});

test('the home page has SEO and social meta tags', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/asimcreative\.github\.io\/ecommerce-store-template\/">/);
  for (const property of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`), property);
  }
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  const image = html.match(/<meta property="og:image" content="https:\/\/asimcreative\.github\.io\/ecommerce-store-template\/([^"]+)">/);
  assert.ok(image && existsSync(join(root, image[1])), 'og:image file exists in the repo');
});

test('every form control has a label', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const labelled = new Set(attrValues(html, 'for'));
    for (const [, inner] of html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)) {
      for (const control of inner.match(/<(?:input|select|textarea)\b[^>]*>/g) || []) labelled.add(control);
    }
    for (const control of html.match(/<(?:input|select|textarea)\b[^>]*>/g) || []) {
      if (/type="(?:hidden|submit|button|reset)"/.test(control)) continue;
      if (/aria-label(?:ledby)?="/.test(control) || labelled.has(control)) continue;
      const id = control.match(/\sid="([^"]+)"/)?.[1];
      if (!id || !labelled.has(id)) problems.push(`${file}: ${control}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('the header and footer are the same on every page', () => {
  const part = (file, re) => read(file).match(re)[0];
  const header = /<header class="site-header">[\s\S]*?<\/header>/;
  const footer = /<footer class="site-footer">[\s\S]*?<\/footer>/;
  for (const file of shellPages) {
    assert.equal(part(file, header), part('index.html', header), `${file}: header`);
    assert.equal(part(file, footer), part('index.html', footer), `${file}: footer`);
    assert.doesNotMatch(part(file, header), /aria-current/, `${file}: current link is set by script`);
  }
});

test('products are consistent: ids, SKUs, variants, prices and categories', () => {
  const categoryIds = new Set(categories.map((c) => c.id));
  assert.equal(new Set(products.map((p) => p.id)).size, products.length, 'unique product ids');
  const skus = products.flatMap((p) => p.variants.map((v) => v.sku));
  assert.equal(new Set(skus).size, skus.length, 'unique SKUs');
  for (const p of products) {
    assert.ok(categoryIds.has(p.category), `${p.id}: category`);
    assert.ok(Number.isInteger(p.price) && p.price > 0, `${p.id}: whole rupee price`);
    if (p.compareAt) assert.ok(Number.isInteger(p.compareAt) && p.compareAt > p.price, `${p.id}: compare-at above price`);
    assert.ok(p.rating >= 0 && p.rating <= 5, `${p.id}: rating`);
    assert.match(p.added, /^\d{4}-\d{2}-\d{2}$/, `${p.id}: added date`);
    assert.ok(p.description.length > 40 && p.details.length > 0, `${p.id}: copy`);
    const colorNames = new Set(p.colors.map((c) => c.name));
    for (const c of p.colors) assert.match(c.hex, /^#[0-9a-f]{6}$/, `${p.id}: ${c.name} hex`);
    assert.equal(p.variants.length, p.colors.length * Math.max(1, p.sizes.length), `${p.id}: one variant per colour and size`);
    for (const v of p.variants) {
      assert.ok(colorNames.has(v.color), `${v.sku}: colour`);
      if (p.sizes.length) assert.ok(p.sizes.includes(v.size), `${v.sku}: size`);
      else assert.equal(v.size, undefined, `${v.sku}: no size`);
      assert.ok(Number.isInteger(v.stock) && v.stock >= 0, `${v.sku}: stock`);
      if ('price' in v) assert.ok(Number.isInteger(v.price) && v.price > 0, `${v.sku}: price`);
    }
  }
  for (const c of categories) assert.ok(products.some((p) => p.category === c.id), `${c.id} has products`);
});

test('store settings, coupons and cities are consistent', () => {
  const provinceCodes = new Set(provinces.map((p) => p.code));
  const zones = new Set(Object.keys(store.shipping.zones));
  assert.ok(cities.length > 100, 'cities from every province');
  assert.equal(new Set(cities.map((c) => c.name)).size, cities.length, 'unique city names');
  for (const city of cities) {
    assert.ok(provinceCodes.has(city.province), `${city.name}: province`);
    assert.ok(zones.has(city.zone), `${city.name}: zone`);
  }
  for (const name of ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi']) assert.equal(cities.find((c) => c.name === name)?.zone, 'metro', name);
  for (const zone of Object.values(store.shipping.zones)) assert.ok(Number.isInteger(zone.fee) && zone.fee >= 0);
  assert.deepEqual(store.payments.map((p) => p.id), ['cod', 'bank', 'wallet']);
  const codes = store.coupons.map((c) => c.code);
  assert.equal(new Set(codes).size, codes.length, 'unique coupon codes');
  for (const coupon of store.coupons) {
    assert.equal(coupon.code, coupon.code.toUpperCase(), `${coupon.code}: upper case`);
    assert.ok(['percent', 'fixed', 'shipping'].includes(coupon.type), `${coupon.code}: type`);
  }
  assert.equal(store.currency, 'PKR');
  assert.match(store.email, /@example\.com$/, 'placeholder email');
  assert.equal(store.phone, '0300 0000000', 'placeholder phone');
});

test('no tool or vendor names and no local paths in tracked files', () => {
  // Built from pieces so this file does not match itself.
  const words = [['Cla', 'ude'], ['Anthr', 'opic'], ['Chat', 'GPT'], ['Ope', 'nAI'], ['Co', 'dex'], ['Copi', 'lot'], ['Gem', 'ini'], ['gener', 'ated']]
    .map((parts) => parts.join(''));
  const pattern = new RegExp(`\\b(${words.join('|')})\\b|\\bA${'I'}\\b|${['App', 'Data'].join('')}|[A-Z]:\\\\${'Users'}`, 'i');
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    tracked = files;
  }
  const textual = tracked.filter((f) => !['.png', '.jpg', '.ico', '.woff2'].includes(extname(f)) && existsSync(join(root, f)));
  const hits = textual.filter((f) => pattern.test(read(f)));
  assert.deepEqual(hits, []);
});
