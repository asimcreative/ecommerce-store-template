// Keeps the category page state (filters, sort, page) in the URL so results
// can be shared, bookmarked and restored with the back button.

import { SORTS } from './catalog.js';

export const DEFAULT_SORT = 'featured';

function list(value) {
  return value ? value.split(',').map((v) => v.trim()).filter(Boolean) : [];
}

function wholeNumber(value) {
  if (value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

/** Reads filters from a query string such as "?c=men&size=M,L&sort=price-asc". */
export function parseFilters(search) {
  const params = new URLSearchParams(search);
  const sort = params.get('sort');
  const page = wholeNumber(params.get('page'));
  return {
    category: params.get('c') || '',
    q: (params.get('q') || '').trim(),
    sizes: list(params.get('size')),
    colors: list(params.get('color')),
    min: wholeNumber(params.get('min')),
    max: wholeNumber(params.get('max')),
    inStock: params.get('stock') === '1',
    onSale: params.get('sale') === '1',
    sort: sort && Object.hasOwn(SORTS, sort) ? sort : DEFAULT_SORT,
    page: page && page > 1 ? page : 1,
  };
}

/** Writes filters back to a query string, leaving out anything at its default. */
export function serializeFilters(filters) {
  const params = new URLSearchParams();
  if (filters.category) params.set('c', filters.category);
  if (filters.q) params.set('q', filters.q);
  if (filters.sizes?.length) params.set('size', filters.sizes.join(','));
  if (filters.colors?.length) params.set('color', filters.colors.join(','));
  if (Number.isFinite(filters.min)) params.set('min', String(filters.min));
  if (Number.isFinite(filters.max)) params.set('max', String(filters.max));
  if (filters.inStock) params.set('stock', '1');
  if (filters.onSale) params.set('sale', '1');
  if (filters.sort && filters.sort !== DEFAULT_SORT) params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));
  const query = params.toString().replace(/%2C/g, ',');
  return query ? `?${query}` : '';
}

/** Number of filters the shopper has turned on (category, search, sort and page excluded). */
export function activeFilterCount(filters) {
  return (filters.sizes?.length || 0)
    + (filters.colors?.length || 0)
    + (Number.isFinite(filters.min) ? 1 : 0)
    + (Number.isFinite(filters.max) ? 1 : 0)
    + (filters.inStock ? 1 : 0)
    + (filters.onSale ? 1 : 0);
}
