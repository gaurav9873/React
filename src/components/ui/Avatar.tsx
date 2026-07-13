import { useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  src?: string | null;
  /** Used for the alt text AND to derive the initials fallback. */
  name: string;
  size?: AvatarSize;
}

const SIZES: Record<AvatarSize, string> = {
  sm: 'size-7 text-[0.625rem]',
  md: 'size-9 text-xs',
  lg: 'size-12 text-sm',
};

/** "Ada Lovelace" → "AL", "cher" → "C". Two initials max; more is unreadable at 28px. */
function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function Avatar({ src, name, size = 'md', className, ...props }: AvatarProps) {
  // A 404 on the image URL fires `onError` but leaves a broken-image icon in place, so we
  // have to track the failure in state and swap to initials ourselves. `src` is part of the
  // key-ish identity here: resetting on src change means a retry with a new URL is possible.
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full',
        'bg-brand-100 font-semibold text-brand-700 ring-1 ring-slate-900/5 select-none',
        'dark:bg-brand-900/50 dark:text-brand-200 dark:ring-white/10',
        SIZES[size],
        className,
      )}
      {...props}
    >
      {showImage ? (
        <img
          // Re-mount on src change so a previously-failed URL does not keep the fallback
          // pinned when the consumer supplies a working one.
          key={src}
          src={src ?? undefined}
          // The image *is* the person, so it carries their name. If we also rendered the
          // name as text next to the avatar, this would instead be `alt=""` — the same
          // information twice is worse than once.
          alt={name}
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        // The initials are a visual shorthand; the full name goes to AT rather than "AL",
        // which a screen reader would spell out letter by letter or mispronounce.
        <>
          <span aria-hidden="true">{getInitials(name)}</span>
          <span className="sr-only">{name}</span>
        </>
      )}
    </span>
  );
}
