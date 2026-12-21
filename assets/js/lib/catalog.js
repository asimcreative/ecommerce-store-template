// Catalogue helpers: variant lookups, prices, filtering, sorting, facets and
// pagination. Pure functions, so they run in the browser and in Node tests.

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Single', 'Double', 'Queen', 'King'];

/** Lower-cases and strips accents so "Café" matches "cafe". */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export function variantPrice(product, variant) {
  return variant && Number.isFinite(variant.price) ? variant.price : product.price;
}

/** Compare-at price for a variant: the product compare-at price plus any size surcharge. */
export function variantCompareAt(product, variant) {
  if (!product.compareAt) return null;
  return product.compareAt + (variantPrice(product, variant) - product.price);
}

export function priceRange(product) {
  const prices = (product.variants || []).map((v) => variantPrice(product, v));
  if (!prices.length) return { min: product.price, max: product.price };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function totalStock(product) {
  return (product.variants || []).reduce((sum, v) => sum + Math.max(0, v.stock || 0), 0);
}

export function isInStock(product) {
  return totalStock(product) > 0;
}

export function isOnSale(product) {
  return Boolean(product.compareAt && product.compareAt > product.price);
}

/** Finds the variant for a colour and size. Products without sizes match on colour only. */
export function findVariant(product, { color, size } = {}) {
  return (product.variants || []).find((v) => v.color === color && (v.size ?? null) === (size ?? null)) || null;
}

/** Stable key used in the cart for one product variant. */
export function variantKey(productId, sku) {
  return `${productId}::${sku}`;
}

/** First in-stock variant, falling back to the first variant. */
export function defaultVariant(product) {
  const variants = product.variants || [];
  return variants.find((v) => v.stock > 0) || variants[0] || null;
}

/** Sizes available for a colour, with their stock, in catalogue order. */
export function sizesForColor(product, color) {
  return (product.sizes || []).map((size) => {
    const variant = findVariant(product, { color, size });
    return { size, stock: variant ? variant.stock : 0, available: Boolean(variant && variant.stock > 0) };
  });
}

export function colorHasStock(product, color) {
  return (product.variants || []).some((v) => v.color === color && v.stock > 0);
}

export function compareSizes(a, b) {
  const ia = SIZE_ORDER.indexOf(a);
  const ib = SIZE_ORDER.indexOf(b);
  if (ia !== -1 || ib !== -1) {
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  }
  const na = parseFloat(a);
  const nb = parseFloat(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return String(a).localeCompare(String(b));
}

function searchText(product, categoryName = '') {
  const colors = (product.colors || []).map((c) => c.name).join(' ');
  return normalize(`${product.name} ${product.description || ''} ${colors} ${product.category} ${categoryName} ${(product.details || []).join(' ')}`);
}

/**
 * Filters products. Every option is optional:
 * { category, q, min, max, sizes: [], colors: [], inStock, onSale }
 * - q matches when every word appears in the name, description, colours or details.
 * - min / max compare against the lowest variant price.
 * - sizes and colours match when the product comes in at least one of them. With
 *   inStock, a variant in a chosen size and a chosen colour must be in stock.
 */
export function filterProducts(products, filters = {}, categories = []) {
  const words = normalize(filters.q).split(/\s+/).filter(Boolean);
  const sizes = filters.sizes || [];
  const colors = (filters.colors || []).map(normalize);
  const min = Number.isFinite(filters.min) ? filters.min : null;
  const max = Number.isFinite(filters.max) ? filters.max : null;
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

  return products.filter((product) => {
    if (filters.category && product.category !== filters.category) return false;
    if (words.length) {
      const text = searchText(product, categoryNames.get(product.category));
      if (!words.every((word) => text.includes(word))) return false;
    }
    const { min: low } = priceRange(product);
    if (min !== null && low < min) return false;
    if (max !== null && low > max) return false;
    if (sizes.length && !(product.sizes || []).some((s) => sizes.includes(s))) return false;
    if (colors.length && !(product.colors || []).some((c) => colors.includes(normalize(c.name)))) return false;
    if (filters.inStock && !(product.variants || []).some((v) => v.stock > 0
      && (!sizes.length || sizes.includes(v.size))
      && (!colors.length || colors.includes(normalize(v.color))))) return false;
    if (filters.onSale && !isOnSale(product)) return false;
    return true;
  });
}

export const SORTS = {
  featured: 'Featured',
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  rating: 'Top rated',
};

/** Returns a sorted copy. Ties keep their original order. "featured" puts featured items first, then in-stock items, then the most reviewed. */
export function sortProducts(products, sort = 'featured') {
  const indexed = products.map((product, index) => ({ product, index }));
  const low = (p) => priceRange(p).min;
  const compare = {
    featured: (a, b) => Number(b.featured) - Number(a.featured) || Number(isInStock(b)) - Number(isInStock(a)) || b.reviews - a.reviews,
    newest: (a, b) => String(b.added).localeCompare(String(a.added)),
    'price-asc': (a, b) => low(a) - low(b),
    'price-desc': (a, b) => low(b) - low(a),
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
  }[sort] || (() => 0);
  return indexed
    .sort((a, b) => compare(a.product, b.product) || a.index - b.index)
    .map((entry) => entry.product);
}

/** Options to show in the filter panel, with product counts. */
export function facets(products) {
  const sizeCounts = new Map();
  const colorCounts = new Map();
  let min = Infinity;
  let max = -Infinity;
  for (const product of products) {
    for (const size of new Set(product.sizes || [])) sizeCounts.set(size, (sizeCounts.get(size) || 0) + 1);
    for (const color of product.colors || []) {
      const entry = colorCounts.get(color.name) || { name: color.name, hex: color.hex, count: 0 };
      entry.count += 1;
      colorCounts.set(color.name, entry);
    }
    const range = priceRange(product);
    min = Math.min(min, range.min);
    max = Math.max(max, range.min);
  }
  return {
    sizes: [...sizeCounts].map(([value, count]) => ({ value, count })).sort((a, b) => compareSizes(a.value, b.value)),
    colors: [...colorCounts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    price: products.length ? { min, max } : { min: 0, max: 0 },
  };
}

export function paginate(items, page = 1, perPage = 12) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * perPage;
  return { items: items.slice(start, start + perPage), page: current, pages, total: items.length, start: items.length ? start + 1 : 0, end: Math.min(start + perPage, items.length) };
}

/** Other products from the same category, best rated first. */
export function relatedProducts(products, product, count = 4) {
  return sortProducts(products.filter((p) => p.category === product.category && p.id !== product.id && isInStock(p)), 'rating').slice(0, count);
}
