/**
 * The feature's PUBLIC API.
 *
 * Everything outside `src/features/products/` imports from here and never reaches into a
 * subfolder. That is what makes the internals — the api/ layer, the exact file names, the
 * private helpers — free to change without a repo-wide find-and-replace, and it is what
 * lets a reader see the feature's whole surface in one screen.
 *
 * Note what is NOT exported: `canonicalizeQuery`, `FilterPanel`, `PriceRangeFields`,
 * `SpecRow`. They are implementation. A barrel that re-exports everything is not an API,
 * it is a directory listing.
 */

/* Pages — route-level entry points. */
export { CatalogPage } from './pages/CatalogPage';
export { InfiniteCatalogPage } from './pages/InfiniteCatalogPage';
export { ProductDetailPage } from './pages/ProductDetailPage';

/* Components — reusable outside the feature (the cart drawer renders ProductCards too). */
export { ProductCard, type ProductCardProps } from './components/ProductCard';
export { ProductGrid, type ProductGridProps } from './components/ProductGrid';
export { ProductFilters, type ProductFiltersProps } from './components/ProductFilters';
export { ProductGallery, type ProductGalleryProps } from './components/ProductGallery';
export { SearchBar, type SearchBarProps } from './components/SearchBar';
export { SortSelect, type SortSelectProps } from './components/SortSelect';
export {
  ActiveFilterChips,
  type ActiveFilterChipsProps,
} from './components/ActiveFilterChips';

/* Hooks — data access + catalogue state. */
export { useProducts } from './hooks/useProducts';
export { useInfiniteProducts } from './hooks/useInfiniteProducts';
export { useProduct } from './hooks/useProduct';
export { useRelatedProducts } from './hooks/useRelatedProducts';
export { useCategories } from './hooks/useCategories';
export { useAddToCart } from './hooks/useAddToCart';
export {
  useProductFilters,
  type ProductFiltersApi,
  type ActiveFilter,
  type FilterKey,
} from './hooks/useProductFilters';

/* API — exported so the admin feature can prefetch, and so tests can mock at this seam. */
export {
  fetchProducts,
  fetchProductBySlug,
  fetchRelated,
  fetchCategories,
  DEFAULT_PAGE_SIZE,
} from './api/productApi';
