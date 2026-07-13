import {
  createContext,
  use,
  useCallback,
  useMemo,
  useReducer,
  useRef,
  useEffect,
  useId,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

export type ToastVariant = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
}

type ToastAction =
  | { type: 'PUSH'; toast: Toast }
  | { type: 'DISMISS'; id: string };

function toastReducer(state: Toast[], action: ToastAction): Toast[] {
  switch (action.type) {
    case 'PUSH':
      // Cap the stack. An unbounded toast list is a real production failure mode: a
      // retry loop that fires a toast per failure will paper over the entire viewport.
      return [...state, action.toast].slice(-3);
    case 'DISMISS':
      return state.filter((toast) => toast.id !== action.id);
    default:
      return state;
  }
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
  dismiss: (id: string) => void;
}

/**
 * SPLIT CONTEXTS — an important optimisation, and a great interview talking point.
 *
 * If the toast list and the `toast()` function shared one context, every component that
 * only wants to FIRE a toast (a product card's "Add to cart", the checkout button, ...)
 * would re-subscribe to the toast *list*, and would therefore re-render every time any
 * toast appeared or disappeared anywhere in the app.
 *
 * Splitting them means the dispatch context's value is referentially stable forever
 * (dispatch identity never changes), so firing a toast re-renders only the viewport that
 * actually renders the list — not the 60 product cards that merely might fire one.
 * The same pattern applies to any "state + updaters" context.
 */
const ToastStateContext = createContext<Toast[] | undefined>(undefined);
const ToastDispatchContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);

  // Timers must be cancellable on unmount, and a ref is the correct home for a mutable
  // value that must NOT trigger a re-render when it changes. Writing this to state would
  // cause an infinite render loop; writing it to a plain module variable would leak
  // across provider instances (and across tests).
  const timers = useRef(new Map<string, number>());
  const seq = useRef(0);
  const idPrefix = useId();

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    dispatch({ type: 'DISMISS', id });
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      // useId gives a value that is stable and collision-free across the app (and
      // matches between server and client if this were SSR'd). The counter then keeps
      // each toast from this provider unique. Math.random() would work but breaks
      // hydration and makes tests non-deterministic.
      const id = `${idPrefix}-${seq.current++}`;
      dispatch({ type: 'PUSH', toast: { id, message, variant } });

      const timer = window.setTimeout(() => dismiss(id), 4000);
      timers.current.set(id, timer);
    },
    [dismiss, idPrefix],
  );

  // Clear every pending timer on unmount, or a timer fires into a dead component tree.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const dispatchValue = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastDispatchContext value={dispatchValue}>
      <ToastStateContext value={toasts}>
        {children}
        <ToastViewport />
      </ToastStateContext>
    </ToastDispatchContext>
  );
}

/** The only component that subscribes to the toast LIST. */
function ToastViewport() {
  const toasts = use(ToastStateContext);
  const { dismiss } = useToast();

  if (!toasts?.length) return null;

  return (
    /**
     * role="status" + aria-live="polite" is what makes toasts exist for screen-reader
     * users. Without it, a purely visual toast is invisible to them: the message is
     * appended to the DOM but never announced. "polite" waits for a pause in speech,
     * unlike "assertive", which interrupts — reserve that for genuine errors.
     */
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex items-start justify-between gap-3 rounded-lg px-4 py-3',
            'text-sm font-medium shadow-lg ring-1 ring-black/5',
            toast.variant === 'success' &&
              'bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
            toast.variant === 'error' &&
              'bg-rose-50 text-rose-900 dark:bg-rose-950 dark:text-rose-100',
            toast.variant === 'info' &&
              'bg-slate-900 text-white dark:bg-slate-800',
          )}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            className="shrink-0 opacity-60 transition hover:opacity-100"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

export function useToast(): ToastContextValue {
  const context = use(ToastDispatchContext);
  if (context === undefined) {
    throw new Error('useToast must be used within a <ToastProvider>.');
  }
  return context;
}
