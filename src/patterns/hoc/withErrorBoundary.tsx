import type { ComponentType, ErrorInfo, ReactNode, Ref } from 'react';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { getDisplayName, hoistNonReactStatics } from './hoistNonReactStatics';

export interface WithErrorBoundaryOptions {
  fallback?: (error: Error, reset: () => void) => ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
  resetKeys?: unknown[];
}

/**
 * ✅ THIS IS THE HOC THAT HOOKS CANNOT REPLACE.
 *
 * An error boundary must be a CLASS (only `getDerivedStateFromError` / `componentDidCatch`
 * exist; there is still no hook equivalent — the React team has said a hook version is hard
 * because the mechanism is tied to the class lifecycle), and — more importantly — a boundary
 * has to WRAP the thing it protects. It cannot be *inside* it: a component cannot catch its own
 * render error, because by the time the error is thrown, its own render has already failed.
 *
 * So the concern is structural — "put this component inside another component" — and that is
 * precisely the shape a HOC has and a hook does not. `withErrorBoundary(ProductGrid)` is the
 * cleanest way to say "this widget must never take the whole page down with it".
 *
 * WHERE TO PUT BOUNDARIES: not one at the root (that just turns a crash into a nicer crash).
 * Put them at the seams of independently-recoverable regions — each widget on a dashboard, the
 * recommendations rail, the reviews section. The failure of the "You might also like" carousel
 * must not cost you the checkout button.
 */
export function withErrorBoundary<P extends object>(
  WrappedComponent: ComponentType<P>,
  options: WithErrorBoundaryOptions = {},
) {
  const name = getDisplayName(WrappedComponent as ComponentType<never>);

  const defaultFallback = (error: Error, reset: () => void): ReactNode => (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm dark:border-red-900 dark:bg-red-950/40"
    >
      <p className="font-medium text-red-900 dark:text-red-200">
        {name} could not be displayed.
      </p>
      <p className="mt-1 font-mono text-xs text-red-700 dark:text-red-300">{error.message}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 dark:border-red-800 dark:text-red-200 dark:hover:bg-red-900/40"
      >
        Try again
      </button>
    </div>
  );

  function WithErrorBoundary(props: P & { ref?: Ref<unknown> }) {
    return (
      <ErrorBoundary
        fallback={options.fallback ?? defaultFallback}
        onError={options.onError}
        resetKeys={options.resetKeys}
      >
        <WrappedComponent {...(props as P)} />
      </ErrorBoundary>
    );
  }

  WithErrorBoundary.displayName = `withErrorBoundary(${name})`;

  return hoistNonReactStatics(WithErrorBoundary, WrappedComponent);
}
