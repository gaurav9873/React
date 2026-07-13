import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * The registry a shell page maps over to build its nav and route table.
 *
 * ── WHY `lazy()` HERE, AND WHY IT MATTERS ────────────────────────────────────
 *
 * The pattern lab is heavy: the Performance Lab alone builds a 10,000-product catalogue and a
 * windowing implementation, and the hooks showcase pulls in six more demo trees. Every one of
 * those modules is dead weight for a user who opened the lab to read about HOCs — and, if the lab
 * were imported eagerly by the app's router, dead weight for a user who never opens the lab at all.
 *
 * `lazy(() => import('./x'))` turns each demo into its own Rollup chunk, fetched only when the
 * user actually navigates to it. The `import()` is a promise, and React needs somewhere to park
 * the UI while it resolves — that is what a `<Suspense fallback>` is for. So the SHELL PAGE must
 * render:
 *
 *     <Suspense fallback={<Spinner />}>
 *       <ActiveDemo />
 *     </Suspense>
 *
 * Without the Suspense boundary, React throws: a lazy component suspends on first render, and a
 * suspending component with no boundary above it is an error.
 *
 * WHEN NOT TO BOTHER: lazy-loading a 2KB component behind a click is a net LOSS — you have traded
 * a few bytes of JS for a network round trip and a spinner flash. Split at route boundaries and at
 * genuinely heavy, genuinely optional subtrees (a chart library, a rich-text editor, a modal that
 * 5% of users open). Each of these demos qualifies; a Button does not.
 *
 * Note on the `Component` type: `LazyExoticComponent<ComponentType>` is what `lazy()` returns.
 * The consumer renders it exactly like any other component — the laziness is invisible at the
 * call site, which is the whole point of the API.
 */

export type PatternCategory =
  | 'Component patterns'
  | 'State patterns'
  | 'Performance'
  | 'Error handling'
  | 'Hooks';

export interface PatternEntry {
  /** URL-safe, stable. Suitable for a route param: /patterns/:id */
  id: string;
  title: string;
  category: PatternCategory;
  /** One line. Shown in the nav and as the page subtitle. */
  description: string;
  /** Code-split. Render inside a <Suspense fallback={…}>. */
  Component: LazyExoticComponent<ComponentType>;
  /** For a "what does this teach?" chip row in the nav. Optional for the consumer. */
  tags?: string[];
}

export const PATTERN_REGISTRY: readonly PatternEntry[] = [
  /* ---------------- Component patterns ---------------- */
  {
    id: 'hoc',
    title: 'Higher-Order Components',
    category: 'Component patterns',
    description:
      'withAuth, withErrorBoundary, withLogger — display names, static hoisting, ref forwarding, and why applying a HOC inside render destroys your subtree.',
    tags: ['legacy', 'superseded by hooks', 'still needed for render concerns'],
    Component: lazy(() => import('./hoc/HocDemo')),
  },
  {
    id: 'render-props',
    title: 'Render Props',
    category: 'Component patterns',
    description:
      'children-as-a-function: a zoom lens, a headless toggle with prop getters, and a data fetcher — plus the pyramid of doom that made hooks win.',
    tags: ['headless components', 'wrapper hell'],
    Component: lazy(() => import('./render-props/RenderPropsDemo')),
  },
  {
    id: 'compound',
    title: 'Compound Components',
    category: 'Component patterns',
    description:
      '<Filters>, <Filters.Search>, <Filters.Reset> — implicit state sharing via context, and layout freedom instead of a 15-prop God component.',
    tags: ['context', 'API design'],
    Component: lazy(() => import('./compound/CompoundDemo')),
  },

  /* ---------------- State patterns ---------------- */
  {
    id: 'controlled-uncontrolled',
    title: 'Controlled vs Uncontrolled',
    category: 'State patterns',
    description:
      'The same input built both ways, with live render counts — plus useControllableState and the classic uncontrolled→controlled cursor-jump bug.',
    tags: ['forms', 'react-hook-form', 'useControllableState'],
    Component: lazy(() => import('./controlled-uncontrolled/ControlledUncontrolledDemo')),
  },
  {
    id: 'state-reducer',
    title: 'State Reducer',
    category: 'State patterns',
    description:
      'Inversion of control: the consumer intercepts and overrides state transitions. One stepper, three behaviours, zero new props.',
    tags: ['inversion of control', 'Downshift'],
    Component: lazy(() => import('./state-reducer/StateReducerDemo')),
  },
  {
    id: 'provider',
    title: 'Provider Composition',
    category: 'State patterns',
    description:
      'composeProviders([...]) — kill the provider pyramid with reduceRight. And the two caveats: order still matters, and this fixes readability, not performance.',
    tags: ['context', 'app architecture'],
    Component: lazy(() => import('./provider/ProviderDemo')),
  },

  /* ---------------- Performance ---------------- */
  {
    id: 'perf-memo',
    title: 'React.memo + useCallback',
    category: 'Performance',
    description:
      'The same list with and without memo, and a switch for inline-arrow vs useCallback. Live render counts prove which combination actually bails out.',
    tags: ['memo', 'useCallback', 'render counts'],
    Component: lazy(() => import('./performance/MemoDemo')),
  },
  {
    id: 'perf-usememo',
    title: 'useMemo',
    category: 'Performance',
    description:
      'Filter + sort of 10,000 products with a visible timing readout — and an honest note that memoizing a cheap computation is a net loss.',
    tags: ['useMemo', 'measurement'],
    Component: lazy(() => import('./performance/UseMemoDemo')),
  },
  {
    id: 'perf-transition',
    title: 'useTransition vs useDeferredValue',
    category: 'Performance',
    description:
      'The same slow list, side by side. Transition = you own the setState. Deferred value = you do not, so you lag a copy.',
    tags: ['concurrent React', 'scheduling'],
    Component: lazy(() => import('./performance/TransitionDemo')),
  },
  {
    id: 'perf-virtualization',
    title: 'Virtualized List',
    category: 'Performance',
    description:
      'Hand-rolled windowing over 10,000 rows with a live DOM-node count — and why memoization cannot fix a list this long, only rendering fewer nodes can.',
    tags: ['windowing', 'DOM cost'],
    Component: lazy(() => import('./performance/VirtualizedList')),
  },
  {
    id: 'perf-context',
    title: 'Context Re-renders',
    category: 'Performance',
    description:
      'A context change re-renders EVERY consumer — and React.memo will not save you. The two fixes: split the context, and memoize the value.',
    tags: ['context', 'memo'],
    Component: lazy(() => import('./performance/ContextSplitDemo')),
  },
  {
    id: 'perf-keys',
    title: 'Keys & Reconciliation',
    category: 'Performance',
    description:
      'key={index} vs key={id} on a list of stateful rows. Watch the state attach to the wrong row — a correctness bug, not a performance one.',
    tags: ['reconciliation', 'correctness'],
    Component: lazy(() => import('./performance/KeyDemo')),
  },

  /* ---------------- Error handling ---------------- */
  {
    id: 'error-handling',
    title: 'Error Boundaries',
    category: 'Error handling',
    description:
      'Caught in render, NOT caught in an event handler — and the two ways to get an async error to a boundary. With the reason why, in terms of the call stack.',
    tags: ['ErrorBoundary', 'async errors', 'useErrorBoundary'],
    Component: lazy(() => import('./error-handling/ErrorHandlingDemo')),
  },

  /* ---------------- Hooks showcase ---------------- */
  {
    id: 'hooks-state-effect',
    title: 'useState · useEffect',
    category: 'Hooks',
    description:
      'Lazy init, functional updates, the stale-closure trap; deps forms, and why cleanup runs before EVERY re-run rather than only on unmount.',
    tags: ['useState', 'useEffect'],
    Component: lazy(() => import('./hooks-showcase/StateAndEffect')),
  },
  {
    id: 'hooks-context-reducer-ref',
    title: 'useContext · useReducer · useRef',
    category: 'Hooks',
    description:
      'Dependency injection without prop drilling; a cart reducer that makes illegal states unrepresentable; and useRef doing its two unrelated jobs.',
    tags: ['useContext', 'useReducer', 'useRef'],
    Component: lazy(() => import('./hooks-showcase/ContextReducerRef')),
  },
  {
    id: 'hooks-memo-layout',
    title: 'useMemo · useCallback · useLayoutEffect',
    category: 'Hooks',
    description:
      'Caching a value vs caching a function identity — and a tooltip that must be measured before paint, with a visible flash-vs-no-flash comparison.',
    tags: ['useMemo', 'useCallback', 'useLayoutEffect'],
    Component: lazy(() => import('./hooks-showcase/MemoCallbackLayout')),
  },
  {
    id: 'hooks-imperative-id-debug',
    title: 'useImperativeHandle · useId · useDebugValue',
    category: 'Hooks',
    description:
      'A <SearchInput> exposing focus()/clear() to its parent (an escape hatch — prop-driven design is almost always better), SSR-safe ids, and DevTools labels.',
    tags: ['useImperativeHandle', 'useId', 'useDebugValue'],
    Component: lazy(() => import('./hooks-showcase/ImperativeIdDebug')),
  },
  {
    id: 'hooks-concurrent',
    title: 'useTransition · useDeferredValue · useSyncExternalStore',
    category: 'Hooks',
    description:
      'Interruptible rendering from both sides, plus a tiny cart store with no React in it — and the tearing problem useSyncExternalStore exists to solve.',
    tags: ['concurrent React', 'external stores', 'tearing'],
    Component: lazy(() => import('./hooks-showcase/ConcurrentHooks')),
  },
  {
    id: 'hooks-react-19',
    title: 'useOptimistic · useActionState · useFormStatus',
    category: 'Hooks',
    description:
      'React 19 actions: an optimistic add-to-wishlist with automatic rollback, and a newsletter signup with no isSubmitting state anywhere.',
    tags: ['React 19', 'form actions', 'optimistic UI'],
    Component: lazy(() => import('./hooks-showcase/React19Hooks')),
  },
] as const;

/** Category order for a grouped nav. Derived, so a new category cannot be forgotten. */
export const PATTERN_CATEGORIES: readonly PatternCategory[] = [
  'Component patterns',
  'State patterns',
  'Performance',
  'Error handling',
  'Hooks',
];

export const getPatternById = (id: string): PatternEntry | undefined =>
  PATTERN_REGISTRY.find((entry) => entry.id === id);

export const getPatternsByCategory = (category: PatternCategory): PatternEntry[] =>
  PATTERN_REGISTRY.filter((entry) => entry.category === category);
