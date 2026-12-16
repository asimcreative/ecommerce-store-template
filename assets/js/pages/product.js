// Product page: gallery, colour and size picker with stock per variant,
// quantity, add to cart and related products. product.html?id=p-101&color=Mint&size=M

import { loadAll, showLoadError } from '../data.js';
import { productArt, VIEWS, VIEW_LABELS, swatchStyle } from '../lib/art.js';
import {
  findVariant, defaultVariant, sizesForColor, colorHasStock, variantPrice, variantCompareAt, relatedProducts, isInStock,
} from '../lib/catalog.js';
import { addItem, DEFAULT_MAX_QTY } from '../lib/cart.js';
import { formatPKR, percentOff } from '../lib/money.js';
import { readCart, writeCart } from '../storage.js';
import { toast } from '../app.js';
import { escapeHtml, priceHtml, ratingHtml, productCard, categoryUrl, newestDate } from '../ui.js';

const params = new URLSearchParams(location.search);
const els = {
  name: document.getElementById('product-name'),
  rating: document.getElementById('product-rating'),
  price: document.getElementById('product-price'),
  stage: document.getElementById('gallery-stage'),
  caption: document.getElementById('gallery-caption'),
  thumbs: document.getElementById('thumbs'),
  colors: document.getElementById('color-choices'),
  sizes: document.getElementById('size-choices'),
  colorValue: document.getElementById('color-value'),
  sizeValue: document.getElementById('size-value'),
  sizeGroup: document.getElementById('size-group'),
  stockLine: document.getElementById('stock-line'),
  stockText: document.getElementById('stock-text'),
  qty: document.getElementById('qty'),
  add: document.getElementById('add-to-cart'),
  form: document.getElementById('buy-form'),
};

let product;
let settings;
let selection = { color: null, size: null };
let viewIndex = 0;

const maxQty = () => settings?.maxQtyPerLine || DEFAULT_MAX_QTY;
const colorHex = () => product.colors.find((c) => c.name === selection.color)?.hex;
const currentVariant = () => findVariant(product, selection);

/* Gallery ----------------------------------------------------------------- */
function renderGallery() {
  const view = VIEWS[viewIndex];
  const label = `${product.name} in ${selection.color}, ${VIEW_LABELS[view].toLowerCase()}`;
  els.stage.className = '';
  els.stage.innerHTML = productArt({ art: product.art, color: colorHex(), view, label, uid: 'main' });
  els.caption.textContent = VIEW_LABELS[view];
  els.thumbs.innerHTML = VIEWS.map((v, i) => `<li><button type="button" data-view="${i}" aria-pressed="${i === viewIndex}" aria-label="Show ${VIEW_LABELS[v].toLowerCase()}">${productArt({ art: product.art, color: colorHex(), view: v, uid: `thumb-${i}` })}</button></li>`).join('');
}

function showView(index, focusThumb = false) {
  viewIndex = (index + VIEWS.length) % VIEWS.length;
  renderGallery();
  if (focusThumb) els.thumbs.querySelector(`[data-view="${viewIndex}"]`)?.focus();
}

els.thumbs.addEventListener('click', (event) => {
  const button = event.target.closest('[data-view]');
  if (button) showView(Number(button.dataset.view), true);
});
els.thumbs.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') { event.preventDefault(); showView(viewIndex + 1, true); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); showView(viewIndex - 1, true); }
});
for (const button of document.querySelectorAll('.gallery-nav')) {
  button.addEventListener('click', () => showView(viewIndex + Number(button.dataset.step)));
}

/* Variant picker ---------------------------------------------------------- */
function renderColors() {
  els.colors.innerHTML = product.colors.map((c) => {
    const out = !colorHasStock(product, c.name);
    return `<label class="color-option${out ? ' is-out' : ''}">
      <input type="radio" name="color" value="${escapeHtml(c.name)}"${c.name === selection.color ? ' checked' : ''}>
      <span class="swatch" style="${swatchStyle(c.hex)}"></span>
      <span class="visually-hidden">${escapeHtml(c.name)}${out ? ' (sold out)' : ''}</span>
    </label>`;
  }).join('');
  els.colorValue.textContent = selection.color;
}

function renderSizes() {
  if (!product.sizes.length) {
    els.sizeGroup.hidden = true;
    return;
  }
  els.sizeGroup.hidden = false;
  els.sizes.innerHTML = sizesForColor(product, selection.color).map((s) => `<label class="size-option">
      <input type="radio" name="size" value="${escapeHtml(s.size)}"${s.size === selection.size ? ' checked' : ''}${s.available ? '' : ' disabled'}>
      <span>${escapeHtml(s.size)}<span class="visually-hidden">${s.available ? '' : ' (sold out)'}</span></span>
    </label>`).join('');
  els.sizeValue.textContent = selection.size || 'choose a size';
}

function renderPrice() {
  const variant = currentVariant() || defaultVariant(product);
  const price = variantPrice(product, variant);
  const compareAt = variantCompareAt(product, variant);
  const off = percentOff(price, compareAt);
  els.price.innerHTML = `${priceHtml(price, compareAt)}${off ? `<p class="save">You save ${formatPKR(compareAt - price)} (${off}%)</p>` : ''}`;
}

function renderStock() {
  const variant = currentVariant();
  const stock = variant ? variant.stock : 0;
  els.stockLine.className = 'stock-line';
  if (product.sizes.length && !selection.size) {
    els.stockText.textContent = 'Choose a size';
    els.add.disabled = true;
    return;
  }
  if (stock <= 0) {
    els.stockLine.classList.add('out');
    els.stockText.textContent = isInStock(product) ? 'Sold out in this option. Try another colour or size.' : 'Sold out';
  } else if (stock <= 3) {
    els.stockLine.classList.add('low');
    els.stockText.textContent = `Only ${stock} left`;
  } else {
    els.stockText.textContent = 'In stock, ready to ship';
  }
  els.add.disabled = stock <= 0;
  const limit = Math.max(1, Math.min(stock, maxQty()));
  els.qty.max = String(limit);
  if (Number(els.qty.value) > limit) els.qty.value = String(limit);
  updateQtyButtons();
}

function syncUrl() {
  const query = new URLSearchParams({ id: product.id, color: selection.color });
  if (selection.size) query.set('size', selection.size);
  history.replaceState(null, '', `product.html?${query}`);
}

function renderAll() {
  renderColors();
  renderSizes();
  renderPrice();
  renderStock();
  renderGallery();
}

els.form.addEventListener('change', (event) => {
  if (event.target.name === 'color') {
    selection.color = event.target.value;
    // Keep the size if it is available in the new colour, otherwise pick the first available one.
    const sizes = sizesForColor(product, selection.color);
    if (product.sizes.length && !sizes.find((s) => s.size === selection.size && s.available)) {
      selection.size = sizes.find((s) => s.available)?.size || null;
    }
    renderAll();
    els.colors.querySelector('input:checked')?.focus();
  }
  if (event.target.name === 'size') {
    selection.size = event.target.value;
    renderSizes();
    renderPrice();
    renderStock();
    els.sizes.querySelector('input:checked')?.focus();
  }
  syncUrl();
});

/* Quantity and add to cart ----------------------------------------------- */
function clampQty() {
  const max = Number(els.qty.max) || maxQty();
  const value = Math.min(Math.max(1, Math.floor(Number(els.qty.value) || 1)), max);
  els.qty.value = String(value);
  return value;
}

function updateQtyButtons() {
  const value = Number(els.qty.value) || 1;
  document.querySelector('[data-qty="-1"]').disabled = value <= 1;
  document.querySelector('[data-qty="1"]').disabled = value >= (Number(els.qty.max) || maxQty());
}

for (const button of document.querySelectorAll('[data-qty]')) {
  button.addEventListener('click', () => {
    els.qty.value = String((Number(els.qty.value) || 1) + Number(button.dataset.qty));
    clampQty();
    updateQtyButtons();
  });
}
els.qty.addEventListener('change', () => { clampQty(); updateQtyButtons(); });

els.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const variant = currentVariant();
  if (!variant || variant.stock <= 0) return;
  const qty = clampQty();
  const result = addItem(readCart(), { productId: product.id, sku: variant.sku, qty }, { stock: variant.stock, maxQty: maxQty() });
  if (result.added === 0) {
    toast(`You already have the most we can sell of this option in your cart.`, { href: 'cart.html', linkText: 'View cart', kind: 'info' });
    return;
  }
  writeCart(result.cart);
  const what = `${product.name} (${[variant.color, variant.size].filter(Boolean).join(', ')})`;
  toast(result.limited ? `Added ${result.added} of ${qty}: only ${variant.stock} in stock. ${what}` : `Added to cart: ${result.added} x ${what}`, { href: 'cart.html', linkText: 'View cart' });
});

/* Page -------------------------------------------------------------------- */
function notFound() {
  document.title = 'Product not found · Sitara Store';
  els.name.textContent = 'Product not found';
  document.getElementById('crumb-current').textContent = 'Not found';
  document.getElementById('product').innerHTML = `<div class="empty-state"><h2>We could not find that product</h2><p>It may have been removed, or the link is incomplete.</p><a class="btn btn-primary" href="category.html">Browse all products</a></div>`;
  document.getElementById('related-section').hidden = true;
}

function start([products, categories, storeSettings]) {
  settings = storeSettings;
  product = products.find((p) => p.id === params.get('id'));
  if (!product) {
    // Keep the h1 so the page still has one, then show the message.
    const h1 = els.name;
    notFound();
    document.getElementById('product').prepend(h1);
    return;
  }

  const fallback = defaultVariant(product);
  const askedColor = product.colors.some((c) => c.name === params.get('color')) ? params.get('color') : fallback.color;
  selection.color = askedColor;
  const sizes = sizesForColor(product, askedColor);
  const askedSize = params.get('size');
  if (product.sizes.length) {
    selection.size = sizes.some((s) => s.size === askedSize) ? askedSize
      : askedColor === fallback.color ? fallback.size : sizes.find((s) => s.available)?.size || null;
  }

  const category = categories.find((c) => c.id === product.category);
  document.title = `${product.name} · Sitara Store`;
  document.querySelector('meta[name="description"]').setAttribute('content', `${product.name} for ${formatPKR(product.price)}. ${product.description}`);
  const crumb = document.getElementById('crumb-category');
  crumb.textContent = category?.name || 'Shop';
  crumb.href = category ? categoryUrl(category.id) : 'category.html';
  document.getElementById('crumb-current').textContent = product.name;

  els.name.textContent = product.name;
  els.rating.innerHTML = ratingHtml(product.rating, product.reviews);
  document.getElementById('product-description').innerHTML = `<p>${escapeHtml(product.description)}</p>`;
  document.getElementById('product-details').innerHTML = product.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('');

  renderAll();
  updateQtyButtons();

  const related = relatedProducts(products, product);
  const newest = newestDate(products);
  document.getElementById('related-grid').innerHTML = related.map((p) => productCard(p, { uid: `rel-${p.id}`, newest })).join('');
  document.getElementById('related-section').hidden = related.length === 0;
}

loadAll(['products', 'categories', 'store']).then(start).catch(showLoadError);
