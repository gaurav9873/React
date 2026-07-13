import { useRef, useState, type ReactNode } from 'react';

export interface MousePosition {
  x: number;
  y: number;
  /** Normalised 0–1 within the tracked element — handy for a zoom lens. */
  ratioX: number;
  ratioY: number;
  isInside: boolean;
}

export interface MouseTrackerProps {
  /**
   * `children` AS A FUNCTION. The component owns the STATE; the caller owns the MARKUP.
   *
   * That inversion is the entire pattern. `MouseTracker` knows how to track a pointer and
   * knows nothing about what should be drawn; the consumer knows exactly what to draw and
   * nothing about pointer maths.
   */
  children: (state: MousePosition) => ReactNode;
  className?: string;
}

/**
 * The canonical render-prop component — here doing something an e-commerce site actually does:
 * driving a product-image ZOOM LENS.
 *
 * Note what a hook could NOT do here: this component also renders the tracking surface (the
 * <div> with the mouse handlers) and hands its geometry to the consumer. A `useMousePosition()`
 * hook would give you coordinates but you would have to wire the container up yourself at every
 * call site. Here the container comes with the state, and the consumer just fills it.
 */
export function MouseTracker({ children, className }: MouseTrackerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<MousePosition>({
    x: 0,
    y: 0,
    ratioX: 0.5,
    ratioY: 0.5,
    isInside: false,
  });

  return (
    <div
      ref={ref}
      className={className}
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        setPosition({
          x: Math.round(x),
          y: Math.round(y),
          ratioX: Math.min(1, Math.max(0, x / rect.width)),
          ratioY: Math.min(1, Math.max(0, y / rect.height)),
          isInside: true,
        });
      }}
      onMouseLeave={() => setPosition((prev) => ({ ...prev, isInside: false }))}
    >
      {/* The call. Everything below this line was written by the CONSUMER, not by us. */}
      {children(position)}
    </div>
  );
}
