import { useId, useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

type RatingSize = 'sm' | 'md' | 'lg';

export interface RatingProps {
  /** 0–5, fractional allowed in read-only mode (4.5 renders a half star). */
  value: number;
  /** Number of reviews, rendered as "(128)" beside the stars. */
  count?: number;
  size?: RatingSize;
  /** Turns the display into a radio group the user can set. */
  interactive?: boolean;
  onChange?: (value: number) => void;
  className?: string;
}

const MAX = 5;

const SIZES: Record<RatingSize, string> = {
  sm: 'size-3.5',
  md: 'size-4',
  lg: 'size-6',
};

const TEXT_SIZES: Record<RatingSize, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

/** One star, filled 0–100% via a clipped overlay so 4.5 can render a genuine half star. */
function StarIcon({ fill, size }: { fill: number; size: RatingSize }) {
  return (
    <span className={cn('relative inline-block', SIZES[size])}>
      <Star className={cn(SIZES[size], 'absolute inset-0 text-slate-300 dark:text-slate-700')} />
      <span
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${Math.max(0, Math.min(1, fill)) * 100}%` }}
      >
        <Star className={cn(SIZES[size], 'fill-amber-400 text-amber-400')} />
      </span>
    </span>
  );
}

export function Rating({
  value,
  count,
  size = 'md',
  interactive = false,
  onChange,
  className,
}: RatingProps) {
  const groupId = useId();
  // Preview the rating the pointer/focus is currently over, without committing it.
  const [hovered, setHovered] = useState<number | null>(null);

  if (!interactive) {
    /**
     * Read-only: ONE element with `role="img"` and a complete label — not five icons.
     *
     * Five separate star nodes is the default thing to write and it is genuinely bad. Best
     * case each is `aria-hidden` and the rating is simply *absent* from the a11y tree, so a
     * screen-reader user shopping for a product cannot tell a 5-star item from a 1-star
     * one. Worst case each star carries a label and the user hears "star, star, star, star,
     * star" — five tab-stops-worth of noise that still does not say "4.5".
     *
     * `role="img"` tells AT "this cluster of nodes is a single graphic; do not walk into
     * it", and `aria-label` supplies the alt text. The user hears exactly one sentence:
     * "Rated 4.5 out of 5, 128 reviews." That is the entire information content of the
     * widget, delivered the way an image would deliver it — because that is what it is.
     */
    const label =
      `Rated ${value} out of ${MAX}` + (count != null ? `, ${count} reviews` : '');

    return (
      <span
        role="img"
        aria-label={label}
        className={cn('inline-flex items-center gap-1.5', className)}
      >
        <span className="inline-flex items-center gap-0.5">
          {Array.from({ length: MAX }, (_, i) => (
            <StarIcon key={i} fill={value - i} size={size} />
          ))}
        </span>
        {count != null && (
          // aria-hidden: the count is already inside the role="img" label above. Leaving it
          // exposed would make the reader say "128" a second time.
          <span
            aria-hidden="true"
            className={cn('text-slate-500 dark:text-slate-400', TEXT_SIZES[size])}
          >
            ({count})
          </span>
        )}
      </span>
    );
  }

  /**
   * Interactive: a real radio group.
   *
   * "Pick exactly one of five mutually-exclusive options" is the textbook definition of a
   * radio group, and using the native one means Arrow keys move between stars, Space selects,
   * the group is a single tab stop, and the current value is announced — all from the
   * platform, none of it written by us. Five <button>s would give five tab stops and no
   * notion of a selected value.
   *
   * The inputs are `sr-only` rather than `display:none` / `hidden` — a hidden input is not
   * focusable, which would silently destroy the keyboard behaviour we came here for. They
   * stay in the a11y tree and the accessibility layer; the stars are just their skin.
   */
  const displayed = hovered ?? value;

  return (
    <div
      role="radiogroup"
      aria-label="Rating"
      className={cn('inline-flex items-center gap-0.5', className)}
      onMouseLeave={() => setHovered(null)}
    >
      {Array.from({ length: MAX }, (_, i) => {
        const starValue = i + 1;
        const id = `${groupId}-star-${starValue}`;

        return (
          <label
            key={starValue}
            htmlFor={id}
            onMouseEnter={() => setHovered(starValue)}
            className={cn(
              'cursor-pointer rounded-sm p-0.5 transition-transform',
              'hover:scale-110',
              // The input is visually hidden, so its focus ring would be too. `peer` lets
              // the label — the thing the user can actually see — wear it instead.
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand-500',
            )}
          >
            <input
              id={id}
              type="radio"
              name={groupId}
              value={starValue}
              checked={value === starValue}
              onChange={() => onChange?.(starValue)}
              onFocus={() => setHovered(starValue)}
              onBlur={() => setHovered(null)}
              className="sr-only"
            />
            <StarIcon fill={displayed >= starValue ? 1 : 0} size={size} />
            {/* Each radio needs its own accessible name; "4" alone would be read as a bare
                number with no unit. */}
            <span className="sr-only">
              {starValue} {starValue === 1 ? 'star' : 'stars'}
            </span>
          </label>
        );
      })}
    </div>
  );
}
