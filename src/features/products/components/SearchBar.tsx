import { useId, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Spinner } from '@/components/ui';

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  /** True while the debounce is still pending OR a fetch is in flight. */
  isBusy?: boolean;
  placeholder?: string;
}

/**
 * CONTROLLED vs UNCONTROLLED — and why this input has no choice.
 *
 * An UNCONTROLLED input keeps its value in the DOM node; React only reads it (via a ref or
 * on submit). It is the right default for a big form field nobody needs to observe: fewer
 * renders, less code, and `defaultValue` is all the wiring you need.
 *
 * A CONTROLLED input's value is React state; the DOM is a pure projection of it. That is
 * strictly more machinery — a render per keystroke — so you should be able to justify it.
 *
 * THIS one must be controlled, for three independent reasons, any one of which is enough:
 *
 * 1. THE VALUE HAS TO FLOW BACKWARDS. The URL is the source of truth. When the user hits
 *    Back, removes the "lamp" chip, or clicks "Clear all", the search text must change —
 *    and none of those events happen inside this input. An uncontrolled input owns its own
 *    value and simply would not hear about them; you would be reduced to imperatively
 *    poking `inputRef.current.value`, which is React-with-extra-steps and desynchronises
 *    the moment you miss a case.
 * 2. THE CLEAR BUTTON. It is a sibling that has to blank the field. Same problem.
 * 3. THE PARENT NEEDS THE VALUE ON EVERY KEYSTROKE, because the debounce that feeds the URL
 *    is downstream of it. An uncontrolled input surfaces its value on submit; there is no
 *    submit here.
 *
 * The classic footgun this avoids: `value={x}` with no `onChange` gives a read-only input
 * that swallows every keypress, and `value={x ?? undefined}` flips the input from
 * uncontrolled to controlled mid-life and earns you React's warning about it.
 */
export function SearchBar({
  value,
  onChange,
  isBusy = false,
  placeholder = 'Search products…',
}: SearchBarProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative w-full">
      {/* A placeholder is NOT a label: it disappears the moment the user types, it is not
          reliably announced, and it fails contrast. So there is a real <label>, visually
          hidden but fully present in the accessibility tree. */}
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>

      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
      />

      <input
        id={inputId}
        ref={inputRef}
        type="search"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Escape-to-clear is the convention for search fields; keyboard users expect it
          // and it costs one line.
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        className="focus:ring-brand-500 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pr-20 pl-9 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-transparent focus:ring-2 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
      />

      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        {isBusy && <Spinner size="sm" />}

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              // Return focus to the input, not to <body>. A keyboard user who clears the
              // field and finds their focus dumped at the top of the document has been
              // punished for using the button we gave them.
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="focus-visible:ring-brand-500 rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-neutral-800"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
