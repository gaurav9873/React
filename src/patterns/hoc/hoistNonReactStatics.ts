/**
 * The problem: a HOC returns a NEW component. Anything the original component had hanging off
 * it as a static — `ProductList.fetchData` used by a router's data loader, `Button.displayName`,
 * a `Component.propTypes`, a `Page.getLayout` (the Next.js per-page-layout convention) — is
 * simply GONE from the wrapper, because the wrapper is a different function object.
 *
 *     ProductList.fetchData = loadProducts;
 *     export default withAuth(ProductList);   // ← withAuth(ProductList).fetchData is undefined
 *
 * The router calls `Page.fetchData()`, gets `undefined is not a function`, and you spend an
 * hour convinced the router is broken.
 *
 * The fix is to copy the statics across. `hoist-non-react-statics` is the real package
 * everyone uses; this is the same idea in 15 lines so you can explain WHAT it is doing.
 *
 * "NON-REACT" statics: React's own statics on the wrapper (`displayName`, `defaultProps`,
 * `propTypes`, `contextType`) must NOT be overwritten — the wrapper has deliberately set its
 * own `displayName`, and clobbering it with the inner component's name is exactly the thing
 * that makes HOC stacks unreadable in DevTools. Same for the JS built-ins on every function
 * (`name`, `length`, `prototype`, `caller`, `arguments`), which are not yours to copy.
 */

const REACT_STATICS = new Set([
  'childContextTypes',
  'contextType',
  'contextTypes',
  'defaultProps',
  'displayName',
  'getDefaultProps',
  'getDerivedStateFromError',
  'getDerivedStateFromProps',
  'mixins',
  'propTypes',
  'type',
]);

const KNOWN_FUNCTION_STATICS = new Set([
  'name',
  'length',
  'prototype',
  'caller',
  'callee',
  'arguments',
  'arity',
]);

export function hoistNonReactStatics<Target extends object, Source extends object>(
  target: Target,
  source: Source,
): Target {
  // `getOwnPropertyNames` + `getOwnPropertySymbols`, not `Object.keys`: statics assigned with
  // `Object.defineProperty` are non-enumerable and `Object.keys` would silently skip them.
  const keys: (string | symbol)[] = [
    ...Object.getOwnPropertyNames(source),
    ...Object.getOwnPropertySymbols(source),
  ];

  for (const key of keys) {
    if (typeof key === 'string' && (REACT_STATICS.has(key) || KNOWN_FUNCTION_STATICS.has(key))) {
      continue;
    }

    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (!descriptor) continue;

    try {
      // Copying the DESCRIPTOR, not the value, preserves getters/setters instead of
      // eagerly evaluating them once and freezing the result.
      Object.defineProperty(target, key, descriptor);
    } catch {
      // Non-configurable property on the target — nothing sensible to do but leave it.
    }
  }

  return target;
}

/**
 * A readable name for DevTools. `withAuth(ProductList)` beats `Anonymous` or `_c3`, and once
 * you have three HOCs stacked, a component tree of
 *   withRouter(withAuth(withErrorBoundary(ProductList)))
 * is the difference between debugging in five minutes and debugging in an hour.
 */
export function getDisplayName(Component: React.ComponentType<never>): string {
  return Component.displayName || Component.name || 'Component';
}
