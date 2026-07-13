import { useId, type InputHTMLAttributes, type Ref } from 'react';
import { cn } from '@/lib/cn';
import { useControllableState } from '@/hooks';

export interface HybridInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange'> {
  label: string;
  /** Present ⇒ CONTROLLED: the parent owns the value. */
  value?: string;
  /** Used only on the first render ⇒ UNCONTROLLED: the component owns the value. */
  defaultValue?: string;
  /** Called in BOTH modes. In controlled mode it is the only way the parent finds out. */
  onChange?: (value: string) => void;
  hint?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * The input every design system actually ships: usable EITHER way.
 *
 *     <HybridInput label="Coupon" defaultValue="" />                 ← uncontrolled
 *     <HybridInput label="Coupon" value={code} onChange={setCode} /> ← controlled
 *
 * All the interesting logic lives in `useControllableState` — read the long comment there. The
 * headlines:
 *
 *   - `value !== undefined` decides the mode. Not `!== null`: `null` is a legitimate controlled
 *     value meaning "nothing selected".
 *   - The mode is LOCKED IN on the first render, and flipping it later logs a loud dev error,
 *     because React itself warns about it and the DOM node loses the cursor position when it
 *     happens. (See the demo — you can trigger the bug on purpose.)
 *   - `onChange` fires in BOTH modes, so an uncontrolled parent can still observe.
 *   - In controlled mode the component does NOT optimistically update itself. It reports up and
 *     waits for the new `value` to come back down — which is precisely what gives the parent the
 *     power to reject or transform the change (uppercase a coupon, clamp a quantity to stock).
 *
 * Note this input is always DOM-controlled either way (we always pass `value` to the <input>).
 * That is deliberate: the component owns a value in state regardless, so it can format and
 * validate. `defaultValue` here means "I decide the initial value", not "I use an uncontrolled
 * DOM node" — see `UncontrolledSearch` in the demo for the genuinely-uncontrolled version.
 */
export function HybridInput({
  label,
  value,
  defaultValue = '',
  onChange,
  hint,
  className,
  id: idProp,
  ref,
  ...rest
}: HybridInputProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const hintId = `${id}-hint`;

  const [currentValue, setValue] = useControllableState<string>({
    value,
    defaultValue,
    onChange,
    name: 'HybridInput',
  });

  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        value={currentValue}
        onChange={(event) => setValue(event.target.value)}
        aria-describedby={hint ? hintId : undefined}
        className={cn(
          'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900',
          'focus:outline-2 focus:-outline-offset-1 focus:outline-brand-500',
          'dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100',
          className,
        )}
        {...rest}
      />
      {hint ? (
        <p id={hintId} className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
