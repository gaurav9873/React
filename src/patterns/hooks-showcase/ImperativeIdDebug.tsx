import {
  useDebugValue,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react';
import { Button } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';

/* ================================================================== */
/* useImperativeHandle                                                 */
/* ================================================================== */

export interface SearchInputHandle {
  focus: () => void;
  clear: () => void;
  /** Returns what is currently typed. Note: this is a *pull*, not a subscription. */
  getValue: () => string;
}

interface SearchInputProps {
  ref?: Ref<SearchInputHandle>;
  placeholder?: string;
  onSearch?: (query: string) => void;
}

/**
 * `useImperativeHandle` customises what the PARENT's ref points at.
 *
 * By default, `<SearchInput ref={r} />` on a function component gets you... nothing useful — a
 * function component has no instance. Forward the ref to a DOM node and the parent gets the raw
 * `<input>`, with all 300 of its properties: the parent can now call `.focus()`, but it can also
 * set `.value`, reach `.parentElement`, and generally reach through your abstraction and rearrange
 * your internals. That is a leak.
 *
 * `useImperativeHandle` lets you publish a DELIBERATE, MINIMAL API instead:
 * `{ focus, clear, getValue }` and nothing else.
 *
 * ⚠️  THIS IS AN ESCAPE HATCH, AND PROP-DRIVEN DESIGN IS ALMOST ALWAYS BETTER.
 *
 * "The parent needs to clear the search box" is usually really "the search box's value belongs in
 * the parent" — lift the state, pass `value`/`onChange`, and the imperative handle disappears.
 * Imperative calls are invisible to React's data flow: nothing re-renders, nothing is derivable,
 * and you cannot tell from the JSX that it happens at all.
 *
 * The legitimate cases are the ones the DOM itself is imperative about, and where there is no
 * declarative equivalent:
 *   - FOCUS management  (focus the search box after the user hits "/" — this demo)
 *   - Text selection, scroll-into-view
 *   - Media playback: play() / pause()
 *   - Triggering an animation, opening a native <dialog>
 * Note the pattern: they are all *momentary actions*, not *state*. If it can be expressed as
 * state, it should be.
 *
 * (In React 19 `ref` is a normal prop, so `forwardRef` is gone. Pre-19 this component had to be
 * `forwardRef<SearchInputHandle, Props>((props, ref) => …)`, and `useImperativeHandle(ref, …)`
 * took that second argument.)
 */
function SearchInput({ ref, placeholder = 'Search products…', onSearch }: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');

  useImperativeHandle(
    ref,
    () => ({
      focus: () => inputRef.current?.focus(),
      clear: () => {
        setValue('');
        inputRef.current?.focus();
      },
      getValue: () => value,
    }),
    // The dep array matters: without `value`, `getValue` would close over the first render's
    // empty string forever — a stale closure hiding inside an imperative handle, which is a
    // genuinely nasty one to debug because nothing about the call site looks wrong.
    [value],
  );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSearch?.(value);
      }}
      className="flex gap-2"
    >
      <label className="sr-only" htmlFor="imperative-search">
        Search products
      </label>
      <input
        id="imperative-search"
        ref={inputRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <Button type="submit" size="sm" variant="outline">
        Search
      </Button>
    </form>
  );
}

function ImperativeHandleDemo() {
  const searchRef = useRef<SearchInputHandle>(null);
  const [readValue, setReadValue] = useState<string | null>(null);

  return (
    <DemoPanel
      title="useImperativeHandle — a deliberate, minimal API for the parent"
      footer="The parent can call focus(), clear() and getValue(). It CANNOT reach the <input> itself — that is the point."
    >
      <SearchInput ref={searchRef} onSearch={(query) => setReadValue(query)} />

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => searchRef.current?.focus()}>
          parent → focus()
        </Button>
        <Button size="sm" variant="ghost" onClick={() => searchRef.current?.clear()}>
          parent → clear()
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setReadValue(searchRef.current?.getValue() ?? '')}
        >
          parent → getValue()
        </Button>
      </div>

      {readValue !== null ? (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          Parent read: <code className="font-mono">&quot;{readValue}&quot;</code>
        </p>
      ) : null}
    </DemoPanel>
  );
}

/* ================================================================== */
/* useId                                                               */
/* ================================================================== */

/**
 * A stable, unique, SSR-safe id.
 *
 * WHY NOT `Math.random()` or a module-level counter:
 *   - RANDOM ids differ between the server render and the client hydration. React sees a
 *     mismatch and, worse, the `for`/`id` pair can end up pointing at nothing — the label stops
 *     being clickable and screen readers stop announcing it.
 *   - A MODULE COUNTER collides the moment the component appears twice on a page (it does), and
 *     duplicate `id`s mean `<label for="x">` silently binds to the FIRST match. Now clicking the
 *     second field's label focuses the first field, and nobody can reproduce it.
 *
 * `useId` gives the same value on the server and the client for the same component position, and
 * a different value per instance. It is deliberately opaque (`«r0»`-ish) so you cannot be tempted
 * to build selectors on it.
 *
 * NOT FOR: list keys. `useId` is per-COMPONENT-INSTANCE, not per item of data — a key must come
 * from the data's identity (see the Key demo). And not for CSS selectors.
 */
function IdDemo() {
  // ONE useId, several derived ids. That is the idiomatic use — do not call useId five times.
  const id = useId();
  const emailId = `${id}-email`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const [email, setEmail] = useState('');
  const invalid = email.length > 0 && !email.includes('@');

  return (
    <div className="space-y-1">
      <label
        htmlFor={emailId}
        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
      >
        Email for order updates
      </label>
      <input
        id={emailId}
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        // aria-describedby wires the hint AND the error to the field. Without a unique id this
        // silently attaches to the wrong instance when the component renders twice.
        aria-describedby={invalid ? `${hintId} ${errorId}` : hintId}
        aria-invalid={invalid}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <p id={hintId} className="text-[0.6875rem] text-slate-500">
        We only use this for delivery notifications.
      </p>
      {invalid ? (
        <p id={errorId} className="text-[0.6875rem] text-red-600 dark:text-red-400">
          That does not look like an email address.
        </p>
      ) : null}
      <p className="pt-1 font-mono text-[0.625rem] text-slate-400">useId() → {id}</p>
    </div>
  );
}

/* ================================================================== */
/* useDebugValue                                                       */
/* ================================================================== */

/**
 * Labels a CUSTOM hook in React DevTools. It does nothing in the UI — its entire audience is the
 * person with the DevTools panel open.
 *
 * Without it, DevTools shows `Stock: {…}` or a bare number and you have to expand it. With it,
 * the hook reads `Stock: "LOW — 3 left"` right there in the list.
 *
 * TWO THINGS TO KNOW:
 *   - It ONLY works inside a custom hook. Calling it in a component does nothing.
 *   - The second argument is a LAZY FORMATTER: `useDebugValue(date, d => d.toISOString())`. React
 *     only calls it when DevTools is actually open, so expensive formatting costs nothing in
 *     production. That is the detail interviewers are checking for.
 */
function useStockStatus(stock: number) {
  const status = stock === 0 ? 'OUT_OF_STOCK' : stock < 5 ? 'LOW' : 'IN_STOCK';

  // The lazy formatter form: not evaluated unless DevTools is inspecting this hook.
  useDebugValue(stock, (value) =>
    value === 0 ? 'OUT OF STOCK' : value < 5 ? `LOW — ${value} left` : `IN STOCK (${value})`,
  );

  return status;
}

function DebugValueDemo() {
  const [stock, setStock] = useState(3);
  const status = useStockStatus(stock);

  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-700 dark:text-slate-300">
        Stock: <strong className="tabular-nums">{stock}</strong> → status:{' '}
        <code className="font-mono text-xs">{status}</code>
      </p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setStock((s) => Math.max(0, s - 1))}>
          −1
        </Button>
        <Button size="sm" variant="outline" onClick={() => setStock((s) => s + 3)}>
          +3
        </Button>
      </div>
      <p className="text-xs text-slate-500">
        Open React DevTools → Components → this component. The <code>StockStatus</code> hook shows
        its formatted label. The formatter is not even called unless DevTools is open.
      </p>
    </div>
  );
}

/* ================================================================== */

export function ImperativeIdDebugShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection title="useImperativeHandle">
        <ImperativeHandleDemo />
      </DemoSection>

      <DemoSection title="useId · useDebugValue">
        <SplitView>
          <DemoPanel
            title="useId — stable, unique, SSR-safe"
            footer="Never Math.random() (hydration mismatch) and never an index (collides when the component renders twice)."
          >
            <IdDemo />
          </DemoPanel>

          <DemoPanel
            title="useDebugValue — for the person with DevTools open"
            footer="Only works inside a CUSTOM hook. The formatter argument is lazy, so it costs nothing in production."
          >
            <DebugValueDemo />
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="useImperativeHandle is an escape hatch">
        <p>
          Ask first whether the state belongs in the parent. “The parent needs to clear the search
          box” usually means the search value should have been lifted — pass{' '}
          <code>value</code>/<code>onChange</code> and the imperative handle evaporates.
        </p>
        <p>
          Imperative calls are invisible to React&apos;s data flow: nothing re-renders, nothing is
          derivable, and a reader of the JSX cannot see that they happen. Keep them for the things
          the DOM is genuinely imperative about — <strong>momentary actions</strong>, not state:
          focus, scroll, text selection, media playback, animations.
        </p>
      </Takeaway>
    </div>
  );
}

export default ImperativeIdDebugShowcase;
