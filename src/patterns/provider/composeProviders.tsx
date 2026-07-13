import type { ComponentType, ReactNode } from 'react';

/**
 * ============================================================================
 *  PROVIDER COMPOSITION — killing the provider pyramid
 * ============================================================================
 *
 * Every real app's root ends up looking like this:
 *
 *     <QueryClientProvider client={queryClient}>
 *       <ReduxProvider store={store}>
 *         <ThemeProvider>
 *           <AuthProvider>
 *             <ToastProvider>
 *               <CartProvider>
 *                 <RouterProvider router={router} />
 *               </CartProvider>
 *             </ToastProvider>
 *           </AuthProvider>
 *         </ThemeProvider>
 *       </ReduxProvider>
 *     </QueryClientProvider>
 *
 * Sixteen levels of indentation, a diff that touches ten lines when you add one provider, and a
 * closing-tag jenga tower that nobody wants to reorder. `composeProviders` flattens it to a list:
 *
 *     const AppProviders = composeProviders([
 *       provider(QueryClientProvider, { client: queryClient }),
 *       provider(ReduxProvider, { store }),
 *       ThemeProvider,
 *       AuthProvider,
 *       ToastProvider,
 *       CartProvider,
 *     ]);
 *
 *     <AppProviders><RouterProvider router={router} /></AppProviders>
 *
 * ⚠️  ORDER STILL MATTERS, and the flat list makes that easy to forget. The FIRST entry is the
 *     OUTERMOST provider. If `AuthProvider` calls `useQuery`, it must sit INSIDE
 *     `QueryClientProvider` — i.e. LATER in the array. Reordering two lines in this array is a
 *     real change with real consequences, even though it looks like sorting a list. That
 *     hazard is the honest cost of the pattern, and it is why the array is typed as ordered and
 *     documented rather than sorted alphabetically.
 *
 * WHAT THIS DOES NOT FIX: the pyramid is a *readability* problem, not a performance problem.
 * Nesting providers costs essentially nothing. What DOES cost you is a provider whose value is a
 * fresh object every render — see `patterns/performance/ContextSplitDemo`. Flattening the
 * pyramid does not make a badly-memoized provider any cheaper.
 *
 * ALTERNATIVE WORTH KNOWING: you often do not need the provider at all. A module-scope store
 * (Zustand, Redux with a singleton, `useSyncExternalStore` over a plain object) needs no context
 * and therefore no provider — and gives you selector-level subscriptions for free, which context
 * cannot do. The pyramid is partly a symptom of using context as a state manager.
 */

/**
 * A provider entry: either a bare component (it needs no props beyond `children`), or a
 * `[Component, props]` pair for providers that need configuration (`client`, `store`, `router`).
 *
 * TYPING A HETEROGENEOUS LIST is the interesting problem here: every provider has a DIFFERENT
 * prop type, and TypeScript has no existential types to say "some P, and I promise the props
 * match it". The usual escape is `ComponentType<any>` — which silently gives up all checking, so
 * `[QueryClientProvider, { clientt: qc }]` (note the typo) compiles happily and explodes at
 * runtime.
 *
 * The fix is the `provider()` helper below: it captures `P` at the CALL SITE, where both the
 * component and its props are known, checks them against each other there, and only then erases
 * the type. One contained, deliberate cast inside the helper buys full type safety for every
 * consumer — and no `any` anywhere.
 */
export type ProviderEntry =
  | ComponentType<{ children: ReactNode }>
  | readonly [ComponentType<{ children: ReactNode }>, Record<string, unknown>];

/**
 * Pair a provider with its props, type-checked.
 *
 *     provider(QueryClientProvider, { client: queryClient })   ✅
 *     provider(QueryClientProvider, { clientt: queryClient })  ❌ compile error, as it should be
 */
export function provider<P extends { children: ReactNode }>(
  Component: ComponentType<P>,
  props: Omit<P, 'children'>,
): ProviderEntry {
  // The cast is safe precisely BECAUSE the signature above already proved that `props` matches
  // `Component`'s prop type. Everything after this point only ever spreads them back together.
  return [
    Component as unknown as ComponentType<{ children: ReactNode }>,
    props as Record<string, unknown>,
  ] as const;
}

export interface ComposedProvidersProps {
  children: ReactNode;
}

export function composeProviders(
  entries: readonly ProviderEntry[],
): ComponentType<ComposedProvidersProps> {
  function ComposedProviders({ children }: ComposedProvidersProps) {
    // reduceRight, not reduce. We build the tree from the INSIDE OUT, so that entries[0] ends up
    // as the outermost element — which is what a reader of the array expects: top of the list =
    // top of the tree.
    return entries.reduceRight<ReactNode>((acc, entry) => {
      const [Provider, props] = Array.isArray(entry)
        ? entry
        : ([entry as ComponentType<{ children: ReactNode }>, {}] as const);

      return <Provider {...props}>{acc}</Provider>;
    }, children);
  }

  ComposedProviders.displayName = 'ComposedProviders';
  return ComposedProviders;
}
