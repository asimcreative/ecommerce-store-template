// Store shell, loaded on every page: theme switch, mobile menu, cart count in
// the header and toast messages.

import { itemCount } from './lib/cart.js';
import { readCart } from './storage.js';
import { escapeHtml, icon } from './ui.js';

const root = document.documentElement;

/* Theme ------------------------------------------------------------------ */
function applyThemeButton(button) {
  const dark = root.getAttribute('data-theme') === 'dark';
  button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
}

for (const button of document.querySelectorAll('[data-action="toggle-theme"]')) {
  applyThemeButton(button);
  button.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('sitara-theme', next);
    } catch {
      // Storage blocked: the theme still changes for this page.
    }
    document.querySelectorAll('[data-action="toggle-theme"]').forEach(applyThemeButton);
  });
}

/* Mobile menu ------------------------------------------------------------ */
const menuButton = document.querySelector('.menu-toggle');
const panel = document.getElementById('mobile-panel');
if (menuButton && panel) {
  const setOpen = (open) => {
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menuButton.querySelector('use')?.setAttribute('href', `assets/img/icons.svg#i-${open ? 'x' : 'menu'}`);
    panel.hidden = !open;
  };
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    setOpen(open);
    if (open) panel.querySelector('input, a')?.focus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      menuButton.focus();
    }
  });
}

/* Cart count ------------------------------------------------------------- */
export function updateCartCount(animate = false) {
  const count = itemCount(readCart());
  for (const link of document.querySelectorAll('.cart-link')) {
    link.setAttribute('aria-label', count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart, empty');
    const badge = link.querySelector('.cart-count');
    if (!badge) continue;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
    if (animate) {
      badge.classList.remove('bump');
      void badge.offsetWidth;
      badge.classList.add('bump');
    }
  }
}
updateCartCount();
window.addEventListener('cart:change', () => updateCartCount(true));

/* Toasts ----------------------------------------------------------------- */
let region;
export function toast(message, { href, linkText, kind = 'check-circle', timeout = 5000 } = {}) {
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.append(region);
  }
  const item = document.createElement('div');
  item.className = 'toast';
  item.innerHTML = `${icon(kind)}<p>${escapeHtml(message)}</p>${href ? `<a href="${escapeHtml(href)}">${escapeHtml(linkText || 'View')}</a>` : ''}`;
  region.append(item);
  setTimeout(() => item.remove(), timeout);
}
