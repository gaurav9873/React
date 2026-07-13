import { useEffect, useState } from 'react';
import {
  ErrorBoundary as LibErrorBoundary,
  useErrorBoundary,
  type FallbackProps,
} from 'react-error-boundary';
import { Bug, ShieldAlert, Zap } from 'lucide-react';
import { Alert, Button } from '@/components/ui';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';

/**
 * ============================================================================
 *  ERROR BOUNDARIES — and the four things they DO NOT catch
 * ============================================================================
 *
 * An error boundary catches errors thrown during:
 *   ✅ RENDER
 *   ✅ a lifecycle method / the body of an effect
 *   ✅ the constructor of a class component below it
 *
 * It does NOT catch:
 *   ❌ EVENT HANDLERS          ← demonstrated below, and the one everyone hits
 *   ❌ ASYNCHRONOUS code       (setTimeout, promise callbacks, async/await after the first tick)
 *   ❌ SERVER-SIDE RENDERING
 *   ❌ errors thrown in the boundary ITSELF
 *
 * WHY? Boundaries work by React CATCHING AN EXCEPTION THAT PROPAGATES UP ITS OWN CALL STACK.
 * When React renders your tree it is inside a try/catch of its own making, so a throw in render
 * unwinds into React's handler and it knows exactly which boundary to blame.
 *
 * An `onClick` handler does NOT run inside that stack. It runs later, in a browser event
 * callback, long after React's render stack has unwound. There is nothing to unwind INTO. Same
 * for a `setTimeout` callback or a `.then()` — by the time they run, React is not on the stack at
 * all. This is not a React limitation so much as how JavaScript stacks work.
 *
 * THE STAKES: since React 16, an uncaught error during render UNMOUNTS THE ENTIRE TREE. Not the
 * component — the tree. The default failure mode for a bug in one product card is a blank white
 * page. A boundary is what turns that into a broken product card.
 */

/* ------------------------------------------------------------------ */
/* 1. Throws in RENDER → caught                                        */
/* ------------------------------------------------------------------ */

function RenderCrasher({ crash }: { crash: boolean }) {
  if (crash) {
    throw new Error('Price formatter received null (thrown during render)');
  }
  return (
    <p className="text-sm text-emerald-600 dark:text-emerald-400">
      Rendering happily. Press the button to throw during render.
    </p>
  );
}

function RenderErrorDemo() {
  const [crash, setCrash] = useState(false);

  return (
    <DemoPanel
      tone="good"
      title={
        <span className="flex items-center gap-2">
          <Bug aria-hidden="true" className="size-4" /> Throw in render — CAUGHT
        </span>
      }
      footer="React is on the stack, so the throw unwinds into its handler and the nearest boundary renders its fallback. The rest of the page is untouched."
    >
      <ErrorBoundary
        // resetKeys: without it, the boundary stays broken forever. It caught an error and set
        // `error` in its own state; nothing clears that state just because the props below it
        // changed. Keying it on `crash` (in a router, on `location.pathname`) is the fix.
        resetKeys={[crash]}
        fallback={(error, reset) => (
          <Alert variant="error" title="Caught by the boundary">
            <p className="font-mono text-xs">{error.message}</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                setCrash(false);
                reset();
              }}
            >
              Reset
            </Button>
          </Alert>
        )}
      >
        <RenderCrasher crash={crash} />
      </ErrorBoundary>

      <Button size="sm" variant="danger" className="mt-3" onClick={() => setCrash(true)}>
        Throw during render
      </Button>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Throws in an EVENT HANDLER → NOT caught                          */
/* ------------------------------------------------------------------ */

function EventCrasher() {
  const [caught, setCaught] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <Button
        size="sm"
        variant="danger"
        onClick={() => {
          // This throws. The boundary wrapping this component will NOT see it — the exception
          // escapes to the browser's global error handler and shows up as an uncaught error in
          // the console. The UI does not change at all, which is arguably worse than a crash:
          // the user pressed "Add to cart", nothing happened, and nobody was told.
          throw new Error('addToCart failed (thrown in an onClick handler)');
        }}
      >
        Throw in onClick (boundary will NOT catch)
      </Button>

      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          // THE FIX for event handlers is boring and correct: try/catch, and put the error in
          // state. You do not need a boundary; you need normal JavaScript error handling and a
          // place to render the message.
          try {
            throw new Error('addToCart failed — but this one is handled');
          } catch (error) {
            setCaught(error instanceof Error ? error.message : String(error));
          }
        }}
      >
        The fix: try/catch → setState
      </Button>

      {caught ? (
        <Alert variant="warning" title="Handled in the event handler">
          <p className="font-mono text-xs">{caught}</p>
        </Alert>
      ) : null}
    </div>
  );
}

function EventErrorDemo() {
  return (
    <DemoPanel
      tone="bad"
      title={
        <span className="flex items-center gap-2">
          <Zap aria-hidden="true" className="size-4" /> Throw in an event handler — NOT caught
        </span>
      }
      footer="Open the console: the error is there, uncaught. The boundary below never fires, because the handler ran in a browser callback long after React's render stack unwound."
    >
      <ErrorBoundary
        fallback={(error) => (
          <Alert variant="error" title="If you can see this, something is very wrong">
            {error.message}
          </Alert>
        )}
      >
        <EventCrasher />
      </ErrorBoundary>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 3. ASYNC errors → two ways to get them to a boundary                */
/* ------------------------------------------------------------------ */

function loadRecommendations(): Promise<string[]> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => reject(new Error('GET /recommendations failed: 500')), 700);
  });
}

/**
 * TECHNIQUE A — the manual trick, and the one to be able to explain.
 *
 * Catch the rejection, put the Error in state, then THROW IT DURING THE NEXT RENDER. Now it is a
 * render-phase error, which is a thing boundaries do catch. You are manually moving the error
 * from the async world (where React cannot see it) into the render world (where it can).
 *
 * This is exactly what react-error-boundary's `useErrorBoundary` does internally.
 */
function AsyncThrowInRender() {
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  // The trick, in one line.
  if (error) throw error;

  return (
    <Button
      size="sm"
      variant="danger"
      isLoading={loading}
      onClick={() => {
        setLoading(true);
        loadRecommendations()
          .catch((caught: unknown) => {
            setLoading(false);
            // Not `throw` — that would be an unhandled rejection nobody sees. Store it, and let
            // the next render do the throwing.
            setError(caught instanceof Error ? caught : new Error(String(caught)));
          });
      }}
    >
      Fetch (fails) → setState + throw in render
    </Button>
  );
}

/**
 * TECHNIQUE B — `useErrorBoundary` from react-error-boundary (already a dependency).
 *
 * Same idea, packaged. `showBoundary(error)` hands the error to the nearest boundary. Prefer this
 * in real code: it is less to get wrong, and it makes the intent obvious to the next reader.
 * Note it needs react-error-boundary's own <ErrorBoundary>, not this app's custom one — the two
 * communicate through react-error-boundary's context.
 */
function AsyncViaHook() {
  const { showBoundary } = useErrorBoundary();
  const [loading, setLoading] = useState(false);

  return (
    <Button
      size="sm"
      variant="danger"
      isLoading={loading}
      onClick={() => {
        setLoading(true);
        loadRecommendations().catch((error: unknown) => {
          setLoading(false);
          showBoundary(error);
        });
      }}
    >
      Fetch (fails) → showBoundary(error)
    </Button>
  );
}

/**
 * The third async case people forget: a rejection with NO handler at all.
 * It never reaches a boundary, and it never reaches the UI. It surfaces only as an
 * `unhandledrejection` event on window — which is why production apps wire that up to Sentry.
 */
function UnhandledRejectionDemo() {
  const [seen, setSeen] = useState<string | null>(null);

  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      setSeen(event.reason instanceof Error ? event.reason.message : String(event.reason));
    };
    window.addEventListener('unhandledrejection', onRejection);
    return () => window.removeEventListener('unhandledrejection', onRejection);
  }, []);

  return (
    <div className="space-y-2">
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          // No .catch(). Nothing in React will ever hear about this.
          void loadRecommendations();
        }}
      >
        Fire a promise with no .catch()
      </Button>
      {seen ? (
        <Alert variant="info" title="Only the global window listener saw it">
          <p className="font-mono text-xs">{seen}</p>
          <p className="mt-1 text-xs">
            No boundary fired. This is why production apps report{' '}
            <code className="font-mono">unhandledrejection</code> to Sentry/Datadog.
          </p>
        </Alert>
      ) : null}
    </div>
  );
}

function LibFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Alert variant="error" title="Caught — via useErrorBoundary().showBoundary()">
      <p className="font-mono text-xs">{message}</p>
      <Button size="sm" variant="outline" className="mt-2" onClick={resetErrorBoundary}>
        Retry
      </Button>
    </Alert>
  );
}

function AsyncErrorDemo() {
  return (
    <DemoPanel
      title={
        <span className="flex items-center gap-2">
          <ShieldAlert aria-hidden="true" className="size-4" /> Async errors — get them into render
        </span>
      }
      footer="A rejected promise is invisible to a boundary. Both fixes work by converting it into a render-phase throw."
    >
      <div className="space-y-4">
        <ErrorBoundary
          fallback={(error, reset) => (
            <Alert variant="error" title="Caught — via throw-in-render">
              <p className="font-mono text-xs">{error.message}</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={reset}>
                Retry
              </Button>
            </Alert>
          )}
        >
          <AsyncThrowInRender />
        </ErrorBoundary>

        {/*
          NOTE: `useErrorBoundary` talks to react-error-boundary's OWN boundary through its own
          context — it cannot signal this app's hand-written <ErrorBoundary>. Mixing the two is a
          real, easy mistake: the hook throws "useErrorBoundary must be used within an
          ErrorBoundary" and the message is not obvious. Pair the hook with its own boundary.
        */}
        <LibErrorBoundary FallbackComponent={LibFallback}>
          <AsyncViaHook />
        </LibErrorBoundary>

        <UnhandledRejectionDemo />
      </div>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */

export function ErrorHandlingDemo() {
  return (
    <div className="space-y-8">
      <Takeaway title="What a boundary catches, and what it does not">
        <p>
          <strong>Caught:</strong> throws during render, in a lifecycle method, or in a
          constructor. React is on the call stack, so the exception unwinds into React&apos;s own
          try/catch and it knows which boundary to blame.
        </p>
        <p>
          <strong>Not caught:</strong> event handlers, <code>setTimeout</code>, promise callbacks,
          SSR, and errors thrown inside the boundary itself. By the time those run, React&apos;s
          render stack has already unwound — there is nothing to unwind into.
        </p>
      </Takeaway>

      <DemoSection title="Three kinds of error, three outcomes">
        <SplitView>
          <RenderErrorDemo />
          <EventErrorDemo />
        </SplitView>
        <AsyncErrorDemo />
      </DemoSection>

      <Takeaway variant="warning" title="Where to put boundaries, and the mistake everyone makes">
        <p>
          <strong>Not just one at the root.</strong> A single root boundary turns a white screen
          into a nicer white screen — the whole app is still gone. Put boundaries at the seams of
          independently recoverable regions: the recommendations rail, the reviews panel, each
          widget on a dashboard. A crash in “You might also like” must not cost you the checkout
          button.
        </p>
        <p>
          <strong>Give them a way out.</strong> A boundary that has caught an error stays broken
          forever — its <code>error</code> state never clears by itself. The user navigates to a
          working page and still sees the error screen. That is what <code>resetKeys</code> is for;
          key it on the route pathname at minimum.
        </p>
        <p>
          <strong>Report from componentDidCatch, not getDerivedStateFromError.</strong>{' '}
          <code>getDerivedStateFromError</code> runs in the <em>render</em> phase and must be pure —
          no logging, no network calls. <code>componentDidCatch</code> runs in the{' '}
          <em>commit</em> phase, where side effects are allowed, and it is handed{' '}
          <code>info.componentStack</code>, which is the only thing that makes a minified
          production stack trace usable.
        </p>
      </Takeaway>
    </div>
  );
}

export default ErrorHandlingDemo;
