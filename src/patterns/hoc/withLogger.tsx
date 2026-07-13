import { useEffect, useRef, type ComponentType, type Ref } from 'react';
import { getDisplayName, hoistNonReactStatics } from './hoistNonReactStatics';

export interface LogEntry {
  at: number;
  message: string;
}

export interface WithLoggerOptions {
  /** Where to send the log lines. Defaults to console; the demo pipes them into the UI. */
  sink?: (entry: LogEntry) => void;
}

/**
 * Logs MOUNT / UNMOUNT / RENDER COUNT for the wrapped component.
 *
 * ⚠️  THIS IS THE HOC YOU SHOULD MOST OFTEN *NOT* WRITE — and knowing that is the point.
 *
 * The logic here ("count renders, log on mount and unmount") is pure stateful behaviour with
 * NO rendering concern at all. That makes it the textbook case for a custom hook:
 *
 *      function ProductList() {
 *        useRenderCount();          // ← same information
 *        useComponentLogger('ProductList');
 *        …
 *      }
 *
 * The hook version adds no node to the tree, cannot collide with the component's props, and
 * you can see it at the call site. The HOC version adds a wrapper component, invisibly, to
 * every instance.
 *
 * It is included here for two honest reasons:
 *   1. It shows the *mechanics* of a HOC on something trivially readable.
 *   2. Sometimes you genuinely cannot edit the wrapped component — it is in node_modules, or
 *      it is one of 200 legacy class components and you want instrumentation on all of them
 *      from one place. Then a HOC applied at the export site is the pragmatic answer.
 *
 * The lifecycle detail worth knowing: the mount log fires ONCE, from an effect with `[]` deps.
 * Under StrictMode in development React mounts → unmounts → remounts every component to smoke
 * out effects that are not cleanup-safe, so you will see mount/unmount/mount. That is not a
 * bug in this HOC — it is React telling you your effect had better survive it.
 */
export function withLogger<P extends object>(
  WrappedComponent: ComponentType<P>,
  options: WithLoggerOptions = {},
) {
  const name = getDisplayName(WrappedComponent as ComponentType<never>);

  function WithLogger(props: P & { ref?: Ref<unknown> }) {
    // Refs, not state: incrementing a render counter in state during render would schedule
    // another render, which would increment it again — an infinite loop.
    const renderCount = useRef(0);
    renderCount.current += 1;

    const sinkRef = useRef(options.sink);
    sinkRef.current = options.sink;

    const log = (message: string) => {
      const entry: LogEntry = { at: Date.now(), message };
      if (sinkRef.current) sinkRef.current(entry);
      else if (import.meta.env.DEV) console.log(`[withLogger] ${message}`);
    };

    const logRef = useRef(log);
    logRef.current = log;

    useEffect(() => {
      logRef.current(`${name} MOUNTED`);
      // The cleanup is the unmount hook. This is where you would flush a session, close a
      // socket, or cancel an in-flight request.
      return () => logRef.current(`${name} UNMOUNTED`);
    }, []);

    useEffect(() => {
      // Runs after EVERY commit (no dep array at all — note the distinction from `[]`).
      logRef.current(`${name} rendered ×${renderCount.current}`);
    });

    return <WrappedComponent {...(props as P)} />;
  }

  WithLogger.displayName = `withLogger(${name})`;

  return hoistNonReactStatics(WithLogger, WrappedComponent);
}
