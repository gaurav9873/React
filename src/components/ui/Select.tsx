import { useId } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends ComponentPropsWithRef<'select'> {
  label: string;
  options: SelectOption[];
  error?: string;
  hint?: string;
  /** Rendered as a disabled, empty-valued first option so it can never be submitted. */
  placeholder?: string;
}

/**
 * A native `<select>` on purpose. A custom listbox is a week of work (typeahead, virtual
 * focus, mobile behaviour) to arrive somewhere *worse* than what the platform gives free —
 * and on mobile the native picker is genuinely better UX. Only reach for a custom one when
 * you need rich option content the platform cannot render.
 *
 * Same a11y contract as Input: see Input.tsx for the `useId` / `aria-describedby` reasoning.
 */
export function Select({
  label,
  options,
  error,
  hint,
  placeholder,
  required,
  className,
  id: idProp,
  defaultValue,
  value,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const id = idProp ?? `${generatedId}-select`;
  const errorId = `${generatedId}-error`;
  const hintId = `${generatedId}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  // An uncontrolled select with a placeholder needs the empty value selected initially,
  // otherwise the browser silently selects the first real option and the "please choose"
  // affordance never shows.
  const uncontrolledDefault =
    value === undefined && defaultValue === undefined && placeholder ? '' : defaultValue;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && (
          <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        <select
          id={id}
          required={required}
          value={value}
          defaultValue={uncontrolledDefault}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'w-full appearance-none rounded-xl border bg-white py-2 pr-9 pl-3 text-sm text-slate-900 shadow-xs',
            'transition-colors duration-150',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
            'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
            'dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800',
            error
              ? 'border-red-500 dark:border-red-500'
              : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600',
            className,
          )}
          {...props}
        >
          {placeholder && (
            // `disabled` + empty value: visible as the prompt, but `required` validation
            // still rejects it, so "— Select a category —" can never be submitted as data.
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>

        {/* `appearance-none` strips the native arrow, so we draw our own. It is decorative
            and `pointer-events-none` so clicks fall through to the select underneath. */}
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
        />
      </div>

      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
