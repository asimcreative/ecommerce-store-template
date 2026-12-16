// Home page: hero art, category tile art, bestsellers, new arrivals and the
// demo newsletter form.

import { loadAll, showLoadError } from '../data.js';
import { productArt } from '../lib/art.js';
import { sortProducts, isInStock, defaultVariant } from '../lib/catalog.js';
import { productCard, skeletonCards, newestDate } from '../ui.js';
import { isEmail } from '../lib/checkout.js';

const featuredGrid = document.getElementById('featured-grid');
const newGrid = document.getElementById('new-grid');
featuredGrid.innerHTML = skeletonCards(4);
newGrid.innerHTML = skeletonCards(4);

function colorOf(product) {
  const variant = defaultVariant(product);
  return (product.colors.find((c) => c.name === variant?.color) || product.colors[0]).hex;
}

function render(products) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const newest = newestDate(products);

  for (const slot of document.querySelectorAll('[data-hero-art]')) {
    const product = byId.get(slot.dataset.heroArt);
    if (product) slot.innerHTML = productArt({ art: product.art, color: colorOf(product), uid: `hero-${product.id}` });
  }
  for (const tile of document.querySelectorAll('[data-tile-art]')) {
    const product = byId.get(tile.dataset.tileArt);
    if (product) tile.insertAdjacentHTML('afterbegin', productArt({ art: product.art, color: colorOf(product), uid: `tile-${product.id}`, cover: true }));
  }

  const available = products.filter(isInStock);
  const featured = sortProducts(available.filter((p) => p.featured), 'rating').slice(0, 4);
  const shownIds = new Set(featured.map((p) => p.id));
  const fresh = sortProducts(available.filter((p) => !shownIds.has(p.id)), 'newest').slice(0, 4);

  featuredGrid.innerHTML = featured.map((p) => productCard(p, { uid: `f-${p.id}`, newest })).join('');
  newGrid.innerHTML = fresh.map((p) => productCard(p, { uid: `n-${p.id}`, newest })).join('');
  featuredGrid.removeAttribute('aria-busy');
  newGrid.removeAttribute('aria-busy');
}

loadAll(['products']).then(([products]) => render(products)).catch((error) => {
  featuredGrid.innerHTML = '';
  newGrid.innerHTML = '';
  showLoadError(error);
});

// Newsletter: validates the address and shows a message. Nothing is sent.
const form = document.getElementById('newsletter-form');
const message = document.getElementById('newsletter-msg');
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = form.elements.email;
  if (!isEmail(input.value)) {
    input.setAttribute('aria-invalid', 'true');
    message.className = 'coupon-msg error';
    message.textContent = 'Enter a valid email address, for example you@example.com.';
    input.focus();
    return;
  }
  input.removeAttribute('aria-invalid');
  message.className = 'coupon-msg ok';
  message.textContent = 'Thanks! You are on the list. (Demo only: no email was sent.)';
  form.reset();
});
