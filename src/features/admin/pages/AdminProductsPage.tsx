import { useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2, PackageSearch } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
} from '@/components/ui';
import { useDebounce } from '@/hooks';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Product, ProductSort } from '@/types/api';
import { useAdminProductList, useDeleteProduct } from '../hooks/useAdminProducts';
import { ProductFormModal } from '../components/ProductFormModal';

const PAGE_SIZE = 10;

const SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'title_asc', label: 'Title A–Z' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

export function AdminProductsPage() {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<ProductSort>('newest');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<Product | null>(null);
  const [isFormOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  /**
   * DEBOUNCE — the input stays instant, the QUERY lags behind it.
   *
   * `search` updates on every keystroke, so the field is fully responsive. `debouncedSearch`
   * settles 300ms after typing stops, and that is what goes into the query key. Typing
   * "wireless headphones" fires ONE request instead of nineteen.
   *
   * Why it is not just about server load: without the debounce those nineteen requests race.
   * Response #12 can land after response #19, and the table ends up showing the results for
   * "wireless headphone" while the input says "wireless headphones". React Query's key-based
   * cache actually saves us from that particular bug (each search string is its own key, and
   * only the current key is rendered) — but the requests are still made, and on a slow
   * connection the user watches the table thrash. Debouncing fixes the cause, not the symptom.
   */
  const debouncedSearch = useDebounce(search, 300);

  // Changing the filter while on page 7 would ask for page 7 of a result set that now has
  // two pages, and the server would correctly return nothing. Resetting the page is a
  // reaction to an external value changing, which is what this effect is: it is NOT derived
  // state (page is genuinely independent state that the user also controls directly).
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort]);

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useAdminProductList({
    q: debouncedSearch || undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });

  const deleteProduct = useDeleteProduct();

  const confirmDelete = () => {
    if (!pendingDelete) return;
    // Fire and close. The optimistic update makes the row vanish immediately; if the server
    // says no, `onError` puts it back and toasts. Keeping the modal open with a spinner
    // would throw away the entire benefit of being optimistic.
    deleteProduct.mutate(pendingDelete);
    setPendingDelete(null);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setFormOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Products
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data ? `${data.meta.total} products` : 'Loading catalogue…'}
          </p>
        </div>
        <Button
          variant="primary"
          onClick={openCreate}
          leftIcon={<Plus className="size-4" aria-hidden="true" />}
        >
          New product
        </Button>
      </header>

      <Card className="mt-6">
        <Card.Header>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <Input
                label="Search"
                type="search"
                placeholder="Search by title or SKU…"
                leftIcon={<Search className="size-4" aria-hidden="true" />}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="w-52">
              <Select
                label="Sort"
                options={SORT_OPTIONS}
                value={sort}
                onChange={(event) => setSort(event.target.value as ProductSort)}
              />
            </div>
          </div>
        </Card.Header>

        <Card.Body>
          {isPending && <TableSkeleton />}

          {isError && (
            <Alert variant="error" title="We couldn't load the catalogue">
              <p>{error.message}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
                Try again
              </Button>
            </Alert>
          )}

          {data && data.items.length === 0 && (
            <EmptyState
              icon={<PackageSearch className="size-8" aria-hidden="true" />}
              title={debouncedSearch ? 'No products match that search' : 'No products yet'}
              description={
                debouncedSearch
                  ? 'Try a different title or SKU.'
                  : 'Create your first product to get the storefront going.'
              }
              action={
                debouncedSearch ? (
                  <Button variant="outline" onClick={() => setSearch('')}>
                    Clear search
                  </Button>
                ) : (
                  <Button variant="primary" onClick={openCreate}>
                    New product
                  </Button>
                )
              }
            />
          )}

          {data && data.items.length > 0 && (
            <div
              className={cn(
                'overflow-x-auto transition-opacity',
                isPlaceholderData && 'opacity-60',
              )}
            >
              {/* A real <table>. A grid of divs loses row/column semantics entirely — a
                  screen reader can no longer say "Price, column 4 of 6" or navigate cell by
                  cell, and the user is left guessing which number is which. Tabular data
                  goes in a table. */}
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Products, with price, stock and status. Each row has edit and delete
                  actions.
                </caption>
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Product
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      SKU
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">
                      Price
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">
                      Stock
                    </th>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      Status
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.items.map((product) => (
                    <tr key={product.id}>
                      {/* scope="row" ties every other cell in the row to this one, so a
                          screen reader reads "Desk Lamp, Price, ₹1,299" instead of "₹1,299". */}
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <span className="flex items-center gap-3">
                          <img
                            src={product.imageUrl}
                            alt=""
                            width={40}
                            height={40}
                            loading="lazy"
                            className="size-10 rounded-md object-cover"
                          />
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {product.title}
                          </span>
                        </span>
                      </th>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {product.sku}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">
                        {formatCurrency(product.price)}
                      </td>
                      <td
                        className={cn(
                          'py-3 pr-4 text-right tabular-nums',
                          product.stock === 0 && 'font-semibold text-rose-600',
                          product.stock > 0 &&
                            product.stock <= 5 &&
                            'font-semibold text-amber-600',
                        )}
                      >
                        {product.stock}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={product.isActive ? 'success' : 'neutral'}>
                          {product.isActive ? 'Active' : 'Hidden'}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(product)}
                            aria-label={`Edit ${product.title}`}
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setPendingDelete(product)}
                            aria-label={`Delete ${product.title}`}
                            className="text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card.Body>

        {data && data.meta.totalPages > 1 && (
          <Card.Footer>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              onPageChange={setPage}
            />
          </Card.Footer>
        )}
      </Card>

      {/*
        `key` forces a fresh mount whenever the target product changes, so react-hook-form
        re-reads `defaultValues` and cannot possibly show the previous product's data. See
        the note in ProductFormModal — this is the declarative half of that fix.
      */}
      <ProductFormModal
        key={editing?.id ?? 'new'}
        isOpen={isFormOpen}
        onClose={() => setFormOpen(false)}
        product={editing}
      />

      <Modal
        isOpen={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete this product?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be removed from the storefront. Existing orders keep their own snapshot of it, so order history is not affected.`
            : ''
        }
        size="sm"
      >
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setPendingDelete(null)}>
            Cancel
          </Button>
          {/* A destructive action gets the danger variant AND an explicit verb. "OK" on a
              delete dialog is how people delete the wrong thing — the button should say what
              it does, so it is readable out of context (which is exactly how a screen-reader
              user encounters it, via the buttons list). */}
          <Button variant="danger" onClick={confirmDelete}>
            Delete product
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-md" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export default AdminProductsPage;
