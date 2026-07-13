import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge conditional class names, with later Tailwind utilities beating earlier ones.
 *
 * Plain `clsx` would produce `"px-2 px-4"` and let CSS source order decide the winner —
 * which is why a `className` prop on a component so often "does nothing". `twMerge`
 * understands Tailwind's conflict groups and drops the losing `px-2`, so a consumer's
 * `className` reliably overrides the component's defaults.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
