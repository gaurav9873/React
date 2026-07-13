import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';

export interface ProductGalleryProps {
  images: string[];
  /** The product title — used to build meaningful alt text for every frame. */
  title: string;
}

/**
 * A main image plus a thumbnail rail, driven entirely from the keyboard.
 *
 * THE ACCESSIBILITY MODEL — this is a TABLIST, and saying so out loud is what makes it
 * work. A rail of six focusable buttons would put six stops in the tab order for what the
 * user perceives as one control; by the time they reach "Add to cart" they have pressed Tab
 * eleven times. The WAI-ARIA "roving tabindex" pattern is the fix and it is the standard
 * answer to "how do I make a composite widget keyboard-friendly":
 *
 *   - the CONTAINER is `role="tablist"`, the thumbs are `role="tab"`,
 *   - exactly ONE thumb has `tabIndex={0}` (the selected one); the rest have `tabIndex={-1}`,
 *     so the whole rail is a single Tab stop,
 *   - ArrowLeft/ArrowRight move BETWEEN thumbs, Home/End jump to the ends,
 *   - and we `.focus()` the newly-selected thumb imperatively, because moving the roving
 *     tabindex without moving the actual DOM focus leaves the keyboard user stranded.
 */
export function ProductGallery({ images, title }: ProductGalleryProps) {
  // Never trust the payload: a product with a null gallery must not render a broken <img>.
  const frames = images.filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);

  // Clamped during render rather than "fixed" in an effect — if the images array shrinks,
  // the correct index is a pure function of the current props and we already have them.
  const safeIndex = Math.min(activeIndex, Math.max(frames.length - 1, 0));
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (frames.length === 0) {
    return (
      <div className="aspect-square w-full rounded-xl bg-neutral-100 dark:bg-neutral-800" />
    );
  }

  const select = (index: number) => {
    const next = (index + frames.length) % frames.length;
    setActiveIndex(next);
    thumbRefs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        select(safeIndex + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        select(safeIndex - 1);
        break;
      case 'Home':
        e.preventDefault();
        select(0);
        break;
      case 'End':
        e.preventDefault();
        select(frames.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-800">
        <img
          key={frames[safeIndex]}
          src={frames[safeIndex]}
          alt={`${title} — view ${safeIndex + 1} of ${frames.length}`}
          width={800}
          height={800}
          // The hero image is the LCP element on this page. `loading="eager"` +
          // `fetchPriority="high"` tells the browser not to treat it like the lazy thumbs —
          // deferring the one image the user came to see is the classic own-goal of applying
          // `loading="lazy"` everywhere by reflex.
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>

      {frames.length > 1 && (
        <div
          role="tablist"
          aria-label={`${title} images`}
          onKeyDown={onKeyDown}
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {frames.map((src, index) => {
            const isActive = index === safeIndex;
            return (
              <button
                key={src}
                ref={(node) => {
                  thumbRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show image ${index + 1} of ${frames.length}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  'focus-visible:ring-brand-500 h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition focus-visible:ring-2 focus-visible:outline-none',
                  isActive
                    ? 'border-brand-600'
                    : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                <img
                  src={src}
                  // The BUTTON already carries the accessible name ("Show image 2 of 5"), so
                  // an alt here would make a screen reader read the same thing twice. An
                  // empty alt is correct and deliberate — the image is decorative *within an
                  // already-labelled control*, which is not the same as an image with no
                  // information.
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
