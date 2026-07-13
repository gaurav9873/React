import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * The one thing you still cannot do with hooks.
 *
 * There is no `useErrorBoundary`, and there never has been: catching a render error
 * requires the `getDerivedStateFromError` / `componentDidCatch` lifecycle, which only
 * exists on class components. (`react-error-boundary` is a popular wrapper, but it is a
 * class internally — it has to be.) So "name something you still need a class component
 * for" has exactly one correct answer, and this is it.
 *
 * WHAT IT CATCHES: errors thrown during rendering, in lifecycle methods, and in the
 * constructors of the tree BELOW it.
 *
 * WHAT IT DOES NOT CATCH — and this is the follow-up question:
 *   - event handlers        (an onClick throw never reaches it; use try/catch)
 *   - async code            (a setTimeout / promise rejection is off the render stack)
 *   - server-side rendering
 *   - errors thrown in the boundary itself
 *
 * The reason is mechanical, not arbitrary: React can only intercept what happens inside
 * its own call stack during a render pass. An onClick handler runs in a browser event
 * callback, long after React's stack has unwound, so there is nothing to unwind TO.
 *
 * WHY IT MATTERS: since React 16, an uncaught render error UNMOUNTS THE ENTIRE TREE.
 * The default is a blank white page, not a broken widget. A boundary is what turns a
 * crash in one product card into a crash in one product card.
 */

interface Props {
  children: ReactNode;
  /** Render prop for the fallback, so the same boundary works for a page or a widget. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  /** Reporting hook — in production this is where Sentry/Datadog gets called. */
  onError?: (error: Error, info: ErrorInfo) => void;
  /**
   * When any value in this array changes, the boundary resets itself.
   * Without it, a boundary that has caught an error stays broken forever: the user
   * navigates to a working page and still sees the error screen, because the boundary's
   * `error` state never cleared. Keying it on the route pathname fixes that.
   */
  resetKeys?: unknown[];
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  /**
   * Runs during the RENDER phase, so it must be pure — no side effects, no logging.
   * Its only job is to map the error to the next state, which flips the boundary to its
   * fallback on the very next render.
   */
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  /**
   * Runs during the COMMIT phase, so side effects are allowed and expected. This is
   * where the error goes to your monitoring service. `info.componentStack` is the piece
   * that makes a production stack trace actually usable — it tells you which component
   * blew up, which the raw JS stack (full of minified React internals) will not.
   */
  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);

    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error, info.componentStack);
    }
  }

  componentDidUpdate(prevProps: Props) {
    if (!this.state.error || !this.props.resetKeys) return;

    const changed = this.props.resetKeys.some(
      (key, i) => !Object.is(key, prevProps.resetKeys?.[i]),
    );
    if (changed) this.reset();
  }

  reset = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return this.props.fallback(this.state.error, this.reset);
    }
    return this.props.children;
  }
}
