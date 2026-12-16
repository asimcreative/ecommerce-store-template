// Category and search page: filters, sorting, active filter chips, pagination
// and a filter drawer on small screens. The state lives in the URL.

import { loadAll, showLoadError } from '../data.js';
import { filterProducts, sortProducts, facets, paginate } from '../lib/catalog.js';
import { parseFilters, serializeFilters, activeFilterCount } from '../lib/url-state.js';
import { formatPKR } from '../lib/money.js';
import { swatchStyle } from '../lib/art.js';
import { productCard, skeletonCards, escapeHtml, icon, newestDate } from '../ui.js';

const PER_PAGE = 12;

const form = document.getElementById('filter-form');
const results = document.getElementById('results');
const count = document.getElementById('result-count');
const chips = document.getElementById('active-chips');
const pagination = document.getElementById('pagination');
const sortSelect = document.getElementById('sort');
const sizeOptions = document.getElementById('size-options');
const colorOptions = document.getElementById('color-options');
const panel = document.getElementById('filters');
const backdrop = document.getElementById('filters-backdrop');
const openButton = document.querySelector('[data-action="open-filters"]');
const filterCount = document.getElementById('filter-count');
const showResults = document.getElementById('show-results');

let products = [];
let categories = [];
let newest = '';
let state = parseFilters(location.search);

results.innerHTML = skeletonCards(6);

/* Reading and writing the form ------------------------------------------ */
function readForm() {
  const data = new FormData(form);
  const number = (name) => {
    const value = String(data.get(name) ?? '').trim();
    if (value === '') return null;
    const n = Math.floor(Number(value));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  return {
    ...state,
    category: String(data.get('c') || ''),
    sizes: data.getAll('size').map(String),
    colors: data.getAll('color').map(String),
    min: number('min'),
    max: number('max'),
    inStock: data.get('stock') === '1',
    onSale: data.get('sale') === '1',
    page: 1,
  };
}

function optionPill(name, value, label, checked, extra = '') {
  return `<label class="option-pill"><input type="checkbox" name="${name}" value="${escapeHtml(value)}"${checked ? ' checked' : ''}><span>${extra}${escapeHtml(label)}</span></label>`;
}

function renderFacets() {
  // Options come from the products in the current category and search, so
  // shoppers never see a size that has no products.
  const scope = filterProducts(products, { category: state.category, q: state.q }, categories);
  const f = facets(scope);
  sizeOptions.innerHTML = f.sizes.map((s) => optionPill('size', s.value, s.value, state.sizes.includes(s.value))).join('');
  document.getElementById('size-fieldset').hidden = f.sizes.length === 0;
  colorOptions.innerHTML = f.colors.map((c) => optionPill('color', c.name, c.name, state.colors.includes(c.name), `<span class="dot" style="${swatchStyle(c.hex)}"></span>`)).join('');
  const min = document.getElementById('price-min');
  const max = document.getElementById('price-max');
  min.placeholder = String(f.price.min || 0);
  max.placeholder = String(f.price.max || 'Any');
}

function syncForm() {
  for (const radio of form.elements.c) radio.checked = radio.value === state.category;
  form.elements.min.value = state.min ?? '';
  form.elements.max.value = state.max ?? '';
  form.elements.stock.checked = state.inStock;
  form.elements.sale.checked = state.onSale;
  sortSelect.value = state.sort;
  for (const input of document.querySelectorAll('.header-search input')) input.value = state.q;
}

/* Rendering --------------------------------------------------------------- */
function categoryName(id) {
  return categories.find((c) => c.id === id)?.name || '';
}

function renderHeading() {
  const category = categories.find((c) => c.id === state.category);
  let title = category ? category.name : 'All products';
  let intro = category ? category.description : 'Clothing, home and accessories from across Pakistan. Filter by size, colour and price, and sort the way you like.';
  if (state.q) {
    title = `Search results for “${state.q}”`;
    intro = category ? `Searching in ${category.name}.` : 'Searching all products.';
  } else if (state.onSale && !category) {
    title = 'Sale';
    intro = 'Reduced prices across the store, while stock lasts.';
  }
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-intro').textContent = intro;
  document.getElementById('crumb-current').textContent = title;
  document.title = `${title} · Sitara Store`;

  // Mark the matching header link as the current page.
  const current = state.q ? null : category ? `category.html?c=${category.id}` : state.onSale && activeFilterCount(state) === 1 ? 'category.html?sale=1' : null;
  for (const link of document.querySelectorAll('.main-nav a, .mobile-panel nav a')) {
    if (current && link.getAttribute('href') === current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function chip(label, key, value = '') {
  return `<li><button type="button" class="chip" data-remove="${key}" data-value="${escapeHtml(value)}">${escapeHtml(label)}${icon('x')}<span class="visually-hidden"> (remove filter)</span></button></li>`;
}

function renderChips() {
  const items = [];
  if (state.q) items.push(chip(`Search: ${state.q}`, 'q'));
  if (state.category && (state.q || activeFilterCount(state))) items.push(chip(categoryName(state.category), 'category'));
  for (const size of state.sizes) items.push(chip(`Size ${size}`, 'size', size));
  for (const color of state.colors) items.push(chip(color, 'color', color));
  if (Number.isFinite(state.min)) items.push(chip(`From ${formatPKR(state.min)}`, 'min'));
  if (Number.isFinite(state.max)) items.push(chip(`Up to ${formatPKR(state.max)}`, 'max'));
  if (state.inStock) items.push(chip('In stock', 'stock'));
  if (state.onSale) items.push(chip('On sale', 'sale'));
  if (items.length > 1) items.push('<li><button type="button" class="chip" data-remove="all">Clear all</button></li>');
  chips.innerHTML = items.join('');
  chips.hidden = items.length === 0;
  const active = activeFilterCount(state);
  filterCount.textContent = active ? `(${active})` : '';
}

function pageLink(page, label, { current = false, rel = '' } = {}) {
  const href = serializeFilters({ ...state, page }) || 'category.html';
  const url = href.startsWith('?') ? `category.html${href}` : href;
  return `<li><a href="${escapeHtml(url)}"${current ? ' aria-current="page"' : ''}${rel ? ` rel="${rel}"` : ''} data-page="${page}">${label}</a></li>`;
}

function renderPagination(page, pages) {
  if (pages <= 1) {
    pagination.innerHTML = '';
    return;
  }
  const items = [];
  if (page > 1) items.push(pageLink(page - 1, `${icon('chevron-left')}<span class="visually-hidden">Previous page</span>`, { rel: 'prev' }));
  for (let p = 1; p <= pages; p++) items.push(pageLink(p, `<span class="visually-hidden">Page </span>${p}`, { current: p === page }));
  if (page < pages) items.push(pageLink(page + 1, `${icon('chevron-right')}<span class="visually-hidden">Next page</span>`, { rel: 'next' }));
  pagination.innerHTML = `<ul class="pagination">${items.join('')}</ul>`;
}

function render() {
  const filtered = sortProducts(filterProducts(products, state, categories), state.sort);
  const view = paginate(filtered, state.page, PER_PAGE);
  state.page = view.page;
  renderHeading();
  renderChips();

  if (!view.total) {
    results.innerHTML = `<li class="empty-state">${icon('search')}<h3>No products match</h3><p>Try removing a filter or searching for something else.</p><button type="button" class="btn btn-outline" data-remove="all">Clear filters</button></li>`;
    results.style.gridTemplateColumns = '1fr';
  } else {
    results.style.gridTemplateColumns = '';
    results.innerHTML = view.items.map((p) => productCard(p, { uid: `r-${p.id}`, newest })).join('');
  }
  results.removeAttribute('aria-busy');
  count.textContent = view.total
    ? `Showing ${view.start}-${view.end} of ${view.total} ${view.total === 1 ? 'product' : 'products'}`
    : '0 products';
  showResults.textContent = `Show ${view.total} ${view.total === 1 ? 'result' : 'results'}`;
  renderPagination(view.page, view.pages);
}

function update(next, { push = true, scroll = false } = {}) {
  const categoryChanged = next.category !== state.category || next.q !== state.q;
  state = next;
  const url = `category.html${serializeFilters(state)}`;
  if (push) history.pushState(null, '', url);
  if (categoryChanged) renderFacets();
  syncForm();
  render();
  if (scroll) document.getElementById('results-title').scrollIntoView({ block: 'start' });
}

/* Events ------------------------------------------------------------------ */
form.addEventListener('change', () => update(readForm()));
form.addEventListener('submit', (event) => {
  event.preventDefault();
  update(readForm());
});
sortSelect.addEventListener('change', () => update({ ...state, sort: sortSelect.value, page: 1 }));

function clearAll() {
  return { ...state, q: '', sizes: [], colors: [], min: null, max: null, inStock: false, onSale: false, page: 1 };
}

document.addEventListener('click', (event) => {
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    const key = remove.dataset.remove;
    const value = remove.dataset.value;
    const next = { ...state, page: 1 };
    if (key === 'all') Object.assign(next, clearAll());
    if (key === 'q') next.q = '';
    if (key === 'category') next.category = '';
    if (key === 'size') next.sizes = state.sizes.filter((s) => s !== value);
    if (key === 'color') next.colors = state.colors.filter((c) => c !== value);
    if (key === 'min') next.min = null;
    if (key === 'max') next.max = null;
    if (key === 'stock') next.inStock = false;
    if (key === 'sale') next.onSale = false;
    update(next);
    (chips.querySelector('button') || document.getElementById('page-title')).focus?.();
    return;
  }
  if (event.target.closest('[data-action="clear-filters"]')) update({ ...clearAll(), q: state.q });
  const pageLinkEl = event.target.closest('#pagination a[data-page]');
  if (pageLinkEl) {
    event.preventDefault();
    update({ ...state, page: Number(pageLinkEl.dataset.page) }, { scroll: true });
  }
});

window.addEventListener('popstate', () => {
  const next = parseFilters(location.search);
  const categoryChanged = next.category !== state.category || next.q !== state.q;
  state = next;
  if (categoryChanged) renderFacets();
  syncForm();
  render();
});

/* Filter drawer on small screens ----------------------------------------- */
const mobileQuery = window.matchMedia('(max-width: 959.98px)');
let lastFocus = null;

function setDrawer(open) {
  panel.classList.toggle('is-open', open);
  backdrop.classList.toggle('is-open', open);
  document.body.classList.toggle('no-scroll', open);
  openButton.setAttribute('aria-expanded', String(open));
  if (open) {
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    lastFocus = document.activeElement;
    panel.querySelector('[data-action="close-filters"]').focus();
  } else {
    panel.removeAttribute('role');
    panel.removeAttribute('aria-modal');
    lastFocus?.focus();
  }
}

openButton.addEventListener('click', () => setDrawer(true));
backdrop.addEventListener('click', () => setDrawer(false));
for (const button of document.querySelectorAll('[data-action="close-filters"]')) button.addEventListener('click', () => setDrawer(false));
panel.addEventListener('keydown', (event) => {
  if (!panel.classList.contains('is-open')) return;
  if (event.key === 'Escape') setDrawer(false);
  if (event.key === 'Tab') {
    const focusable = [...panel.querySelectorAll('button, input, select, a[href]')].filter((el) => !el.disabled && el.offsetParent !== null);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
mobileQuery.addEventListener('change', () => { if (!mobileQuery.matches && panel.classList.contains('is-open')) setDrawer(false); });

/* Start ------------------------------------------------------------------- */
loadAll(['products', 'categories']).then(([productData, categoryData]) => {
  products = productData;
  categories = categoryData;
  newest = newestDate(products);
  if (state.category && !categories.some((c) => c.id === state.category)) state.category = '';
  renderFacets();
  syncForm();
  render();
}).catch((error) => {
  results.innerHTML = '';
  count.textContent = '';
  showLoadError(error);
});
