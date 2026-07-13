import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api, type ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import { useToast } from '@/context/ToastContext';
import type {
  Category,
  PaginationMeta,
  Product,
  ProductQuery,
  UpsertProductPayload,
} from '@/types/api';

type ProductPage = { items: Product[]; meta: PaginationMeta };

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

/**
 * The admin table's list query. It reuses `keys.products.*` on purpose — the admin table
 * and the public catalogue are the SAME resource, and if the admin used its own key
 * namespace, editing a product here would refresh the admin table and leave the storefront
 * serving the old title from cache until it happened to go stale. One resource, one key
 * prefix, one invalidation.
 */
export function useAdminProductList(query: ProductQuery) {
  return useQuery<ProductPage, ApiError>({
    queryKey: keys.products.list(query),
    queryFn: () => api.getPage<Product>('/products', { params: query }),
    placeholderData: keepPreviousData,
  });
}

export function useCategories() {
  return useQuery<Category[], ApiError>({
    queryKey: keys.categories.all,
    queryFn: () => api.get<Category[]>('/categories'),
    // Categories change roughly never. An hour of staleness means the form modal opens
    // instantly from cache instead of firing a request every single time.
    staleTime: 60 * 60 * 1000,
  });
}

/* ------------------------------------------------------------------ */
/* Writes                                                              */
/* ------------------------------------------------------------------ */

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<Product, ApiError, UpsertProductPayload>({
    mutationFn: (payload) => api.post<Product>('/products', payload),
    onSuccess: (product) => {
      // NOT optimistic. We do not know the id, the slug, the createdAt or where the server
      // will sort it — inventing a fake row and then reconciling it is more code and more
      // failure modes than simply waiting 200ms for the real one.
      void queryClient.invalidateQueries({ queryKey: keys.products.all });
      toast(`“${product.title}” created.`, 'success');
    },
    onError: (error) => toast(error.message, 'error'),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<Product, ApiError, { id: number; payload: UpsertProductPayload }>({
    mutationFn: ({ id, payload }) => api.patch<Product>(`/products/${id}`, payload),
    onSuccess: (product) => {
      // Write the server's response straight into the detail cache — we already have the
      // canonical object, so re-fetching it would be a round-trip for data we hold.
      queryClient.setQueryData(keys.products.detail(product.slug), product);
      void queryClient.invalidateQueries({ queryKey: keys.products.lists() });
      toast(`“${product.title}” updated.`, 'success');
    },
    onError: (error) => toast(error.message, 'error'),
  });
}

/* ------------------------------------------------------------------ */
/* Optimistic delete — the full lifecycle                              */
/* ------------------------------------------------------------------ */

/** What `onMutate` hands to `onError` / `onSettled`. */
interface DeleteContext {
  /** Every products-list cache entry we touched, with its pre-mutation value. */
  previousLists: Array<[readonly unknown[], ProductPage | undefined]>;
}

/**
 * DELETE with an optimistic update — the canonical four-phase pattern.
 *
 * The point of optimism: the row disappears in the same frame the admin clicks, instead of
 * 300ms later. On a table where you are cleaning up twenty stale SKUs, that is the
 * difference between a tool that feels like a native app and one that feels like a
 * website from 2009. The price is that you must be able to put it back — and doing that
 * correctly is what the four callbacks below are for.
 *
 * When NOT to do this: when failure is likely (this could 409 if the product is on an open
 * order), or when the user makes an irreversible decision based on the optimistic result.
 * Delete is borderline — it is guarded by a confirm modal, and the rollback restores the
 * exact previous state, so the worst case is "the row comes back and a red toast explains
 * why". That is an acceptable worst case. "Your payment went through (it didn't)" is not.
 */
export function useDeleteProduct() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<void, ApiError, Product, DeleteContext>({
    mutationFn: (product) => api.delete<void>(`/products/${product.id}`),

    /* ---------------- 1. onMutate: cancel, snapshot, write ---------------- */
    onMutate: async (product) => {
      /**
       * (a) CANCEL first, and this is genuinely load-bearing.
       *
       * Suppose a background refetch of the product list is already in flight when the
       * admin hits delete. We optimistically remove the row. Then that in-flight GET — which
       * left the server BEFORE the delete — resolves, and React Query writes its response
       * into the cache. The response still contains the deleted product. The row reappears
       * on screen, for no reason the admin can see, and vanishes again a second later when
       * the invalidation lands. Cancelling the outstanding queries for this key is what
       * stops a stale response from clobbering our optimistic write. Skipping this line is
       * the single most common bug in hand-written optimistic updates.
       */
      await queryClient.cancelQueries({ queryKey: keys.products.all });

      /**
       * (b) SNAPSHOT. There is not ONE product list in the cache — there is one per filter
       * combination the admin has visited (page 1, page 2, "?q=lamp", sorted by price…).
       * `getQueriesData` with a prefix grabs all of them, so the rollback can restore every
       * one. Snapshotting only the "current" list and rolling that back would leave the
       * other cached pages permanently missing a row.
       */
      const previousLists = queryClient.getQueriesData<ProductPage>({
        queryKey: keys.products.lists(),
      });

      /**
       * (c) OPTIMISTIC WRITE. Note we build NEW objects rather than splicing the cached
       * array — the cache is treated as immutable. Mutating it in place would change the
       * object React already rendered, `Object.is` would still say "same reference", and
       * the component would not re-render: state changed, screen didn't.
       *
       * `meta.total` is decremented too. Forget it and the pagination footer says
       * "41 products" over a table showing 40 — a small lie that erodes trust in the tool.
       */
      queryClient.setQueriesData<ProductPage>(
        { queryKey: keys.products.lists() },
        (page) => {
          if (!page) return page;
          const items = page.items.filter((item) => item.id !== product.id);
          if (items.length === page.items.length) return page;
          return {
            ...page,
            items,
            meta: { ...page.meta, total: Math.max(0, page.meta.total - 1) },
          };
        },
      );

      // Whatever we return becomes `context` in onError and onSettled.
      return { previousLists };
    },

    /* ---------------- 2. onError: roll back ---------------- */
    onError: (error, product, context) => {
      // Restore every snapshot, exactly as it was. This is why onMutate returns data rather
      // than, say, refetching in onError: a refetch is a round-trip that can itself fail,
      // and it would briefly show a table that is missing a row that was never deleted.
      context?.previousLists.forEach(([queryKey, page]) => {
        queryClient.setQueryData(queryKey, page);
      });

      // The row visibly reappearing is confusing without an explanation. Say why.
      toast(`Couldn't delete “${product.title}”: ${error.message}`, 'error');
    },

    /* ---------------- 3. onSuccess: confirm ---------------- */
    onSuccess: (_data, product) => {
      toast(`“${product.title}” deleted.`, 'success');
    },

    /* ---------------- 4. onSettled: reconcile ---------------- */
    onSettled: () => {
      /**
       * Invalidate on BOTH paths, success and failure. It is tempting to skip it on
       * success — "the cache already looks right" — but our optimistic write was a GUESS at
       * what the server would do, and a guess is not the same as the truth. Deleting a
       * product may have shifted every subsequent page by one row, changed a category's
       * product count, or been a soft-delete that the server represents as
       * `isActive: false` rather than an absence. Only the server knows. The invalidation
       * is what converts our optimistic guess back into fact — and on the error path it
       * guarantees we re-sync even if the rollback and a concurrent refetch interleaved.
       */
      void queryClient.invalidateQueries({ queryKey: keys.products.all });
    },
  });
}
