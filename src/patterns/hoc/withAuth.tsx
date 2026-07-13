import type { ComponentType, Ref } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui';
import { getDisplayName, hoistNonReactStatics } from './hoistNonReactStatics';

/**
 * ============================================================================
 *  HIGHER-ORDER COMPONENTS — WHEN TO USE / WHEN NOT TO
 * ============================================================================
 *
 * A HOC is just `(Component) => Component`. It was React's answer to code reuse before hooks,
 * and it is how `connect()`, `withRouter()`, `withStyles()` and every HOC in the codebase you
 * are about to inherit were built.
 *
 * ✅ STILL THE RIGHT TOOL when the cross-cutting concern is about RENDERING:
 *    - Wrapping a subtree in an error boundary or a provider  (`withErrorBoundary`).
 *    - CONDITIONALLY RENDERING SOMETHING ELSE ENTIRELY — like this file: an unauthenticated
 *      user must get a redirect, not the page. A hook CANNOT do this. `useAuth()` can tell you
 *      the user is logged out, but it cannot replace the component's output; you would still
 *      have to write `if (!user) return <Navigate/>` by hand in all 12 protected pages, and
 *      the twelfth one will forget.
 *    - Injecting props into a component you do not own / cannot edit (a third-party component).
 *
 * ❌ LARGELY SUPERSEDED BY CUSTOM HOOKS for everything else. If the concern is "share stateful
 *    logic" — a subscription, a fetch, a media query, form state — a hook is strictly better:
 *      - No wrapper component in the tree (HOC stacks make React DevTools a matryoshka doll).
 *      - No PROP COLLISION: two HOCs both injecting `data` and the outer one silently wins.
 *      - Types actually work. Typing a generic HOC that adds and removes props is genuinely
 *        painful; typing a hook is trivial.
 *      - The data flow is VISIBLE. With a hook you can see where `user` came from; with a HOC
 *        it appears in props from nowhere.
 *
 * 📖 You must still be able to READ them, because every codebase older than 2019 is full of
 *    them, and Redux's `connect` is still in production everywhere.
 *
 * ⚠️  THE ONE RULE YOU CANNOT BREAK — DO NOT APPLY A HOC INSIDE RENDER:
 *
 *      function Page() {
 *        const Protected = withAuth(ProductList);   // ☠️  NEW COMPONENT TYPE EVERY RENDER
 *        return <Protected />;
 *      }
 *
 *    React reconciles by comparing element TYPE. `withAuth(ProductList)` returns a brand-new
 *    function object on every render, so the type is different every time, so React does not
 *    diff — it UNMOUNTS the entire subtree and MOUNTS a fresh one. Every bit of component
 *    state is destroyed, every effect re-runs, every input loses focus, scroll position resets,
 *    and any fetch fires again. On every keystroke of the parent.
 *
 *    Same reason you never define a component inside another component's body. Apply HOCs at
 *    MODULE SCOPE, once:  `const ProtectedProductList = withAuth(ProductList);`
 */

export interface WithAuthOptions {
  /** Where to send an unauthenticated user. */
  redirectTo?: string;
  /** Gate on role as well as on being signed in. */
  requireAdmin?: boolean;
  /** Injected so the demo can show the redirect without actually navigating away. */
  onRedirect?: (to: string) => void;
}

/**
 * `P & { ref?: Ref<unknown> }` — REF FORWARDING.
 *
 * `ref` is not a normal prop; historically React stripped it from `props` and delivered it
 * out-of-band, which meant a HOC swallowed it: `<ProtectedInput ref={r} />` attached `r` to
 * the *wrapper*, not to the input, and `r.current.focus()` silently did nothing. Pre-19 the fix
 * was `forwardRef((props, ref) => <Wrapped {...props} ref={ref} />)`.
 *
 * In React 19, `ref` IS a plain prop, so it flows through the spread below by itself — but only
 * if the HOC's prop type does not accidentally exclude it. Spelling it out here is what makes
 * `<ProtectedSearchInput ref={inputRef} />` work.
 */
export function withAuth<P extends object>(
  WrappedComponent: ComponentType<P>,
  options: WithAuthOptions = {},
) {
  const { redirectTo = '/login', requireAdmin = false, onRedirect } = options;

  function WithAuth(props: P & { ref?: Ref<unknown> }) {
    const { isAuthenticated, isAdmin, status } = useAuth();

    // Auth is still being restored from the refresh cookie. Rendering the redirect here would
    // bounce an already-logged-in user to /login on every hard refresh — the single most common
    // bug in hand-rolled auth guards. "Not yet known" is a THIRD state, and it must be handled.
    if (status === 'bootstrapping') {
      return (
        <div className="flex items-center justify-center py-16" aria-busy="true">
          <Spinner size="lg" label="Checking your session" />
        </div>
      );
    }

    if (!isAuthenticated || (requireAdmin && !isAdmin)) {
      onRedirect?.(redirectTo);
      return (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-6 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Redirecting to <code className="font-mono">{redirectTo}</code> —{' '}
          {requireAdmin && isAuthenticated
            ? 'this page is for admins only.'
            : 'you need to be signed in to view this page.'}
        </div>
      );
    }

    return <WrappedComponent {...(props as P)} />;
  }

  // Without this, DevTools shows a tree of components all called "WithAuth", and a stack of
  // three HOCs is unreadable. WITH it: `withAuth(ProductList)`.
  WithAuth.displayName = `withAuth(${getDisplayName(WrappedComponent as ComponentType<never>)})`;

  // And carry the wrapped component's statics across — see hoistNonReactStatics.ts.
  return hoistNonReactStatics(WithAuth, WrappedComponent);
}
