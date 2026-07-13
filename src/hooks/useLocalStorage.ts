import { useCallback, useEffect, useRef, useState } from 'react';

type SetValue<T> = (value: T | ((prev: T) => T)) => void;

/** Fired by `useLocalStorage` itself so that hooks in the SAME tab stay in sync. See below. */
const LOCAL_STORAGE_EVENT = 'app:local-storage';

function readFromStorage<T>(key: string, fallback: T): T {
  // SSR guard. On the server `window` does not exist; returning the fallback means the
  // server render and the first client render agree, which is what avoids a hydration
  // mismatch. (The persisted value then arrives on the *second* client render — that is
  // unavoidable, and the reason "persisted theme flashes" is a real problem that gets solved
  // with a blocking inline script, not with this hook.)
  if (typeof window === 'undefined') return fallback;

  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    // Two distinct failures land here and both must be survivable:
    //  1. The stored string is not valid JSON — someone wrote a raw string under this key in
    //     a previous version of the app, or a browser extension stomped on it. `JSON.parse`
    //     throws, and an unhandled throw here happens during render → white screen.
    //  2. `localStorage` access itself throws — Safari in private mode historically did this,
    //     and it still throws in sandboxed iframes and when a user blocks site data.
    // Either way: fall back, do not crash. A preference is not worth a broken app.
    return fallback;
  }
}

/**
 * State that persists to localStorage, with cross-tab sync.
 *
 * THE `storage` EVENT GOTCHA (the part interviewers actually probe):
 * The browser's `storage` event fires in every OTHER tab of the same origin — but NOT in the
 * tab that made the change. That is by design: the tab that called `setItem` already knows,
 * so the spec does not bother telling it. The consequence is that `storage` alone cannot keep
 * two *components in the same tab* on the same key in sync — tab A's cart badge and tab A's
 * cart drawer would drift apart.
 *
 * Fix: dispatch our own CustomEvent alongside `setItem`, and listen for both. `storage` covers
 * other tabs; the custom event covers this one.
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  // The initial value is captured in a ref so that an inline object literal
  // (`useLocalStorage('draft', { name: '' })`) — a new reference every render — does not
  // invalidate every useCallback below and re-subscribe on every render.
  const initialRef = useRef(initialValue);

  // LAZY INITIALISER (the function form of useState). Passing `readFromStorage(...)` directly
  // would hit localStorage — a synchronous, blocking, main-thread disk read — on EVERY render
  // and then throw the result away. Passing the function means React calls it exactly once,
  // on mount.
  const [stored, setStored] = useState<T>(() => readFromStorage(key, initialRef.current));

  const setValue: SetValue<T> = useCallback(
    (value) => {
      setStored((prev) => {
        // The functional-update form is supported so callers can do
        // `setValue(v => v + 1)` without stale-closure risk.
        const next = value instanceof Function ? value(prev) : value;

        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch (error) {
          // QuotaExceededError. localStorage caps at ~5MB per origin, and it is a shared
          // budget: a big analytics blob written by another part of the app can push you over.
          // React state still updates — the UI stays correct for this session, we just fail to
          // persist. Swallowing this silently in production is defensible; swallowing it
          // silently in development is how you ship a "my cart never saves" bug.
          if (import.meta.env.DEV) {
            console.warn(`[useLocalStorage] failed to persist "${key}"`, error);
          }
        }

        // Tell the rest of THIS tab. Without this, two components on the same key diverge.
        window.dispatchEvent(new CustomEvent(LOCAL_STORAGE_EVENT, { detail: key }));

        return next;
      });
    },
    [key],
  );

  /** Remove the key and fall back to the initial value — "reset to default". */
  const remove = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* nothing sensible to do */
    }
    setStored(initialRef.current);
    window.dispatchEvent(new CustomEvent(LOCAL_STORAGE_EVENT, { detail: key }));
  }, [key]);

  // Re-read when the key changes (the hook is now pointing at a different slot).
  useEffect(() => {
    setStored(readFromStorage(key, initialRef.current));
  }, [key]);

  useEffect(() => {
    const sync = (event: Event) => {
      // `storage` events for OTHER keys, and our custom event for other keys, are noise.
      if (event instanceof StorageEvent && event.key !== null && event.key !== key) return;
      if (event instanceof CustomEvent && event.detail !== key) return;
      setStored(readFromStorage(key, initialRef.current));
    };

    // Cross-TAB: fired by the browser in every other tab on this origin.
    window.addEventListener('storage', sync);
    // Same-TAB: fired by us, above.
    window.addEventListener(LOCAL_STORAGE_EVENT, sync);

    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(LOCAL_STORAGE_EVENT, sync);
    };
  }, [key]);

  // Tuple, like useState — the existing callers destructure two elements, and `remove` is
  // additive so nothing breaks.
  return [stored, setValue, remove] as const;
}
