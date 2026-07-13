import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

/**
 * The compound-component pattern.
 *
 * The alternative is a "configuration" API: `<Card title footer headerAction titleClassName
 * footerAlign hasDivider …>` — fifteen props that exist only to describe a layout the caller
 * could have just *written*. Every new consumer need adds a sixteenth. The props become a
 * bad, private re-implementation of JSX.
 *
 * Compound components invert that: `Card` owns the shell (the border, radius, background,
 * dark-mode treatment — the parts that must stay consistent) and hands the caller slots for
 * everything else. Composition is unbounded and free:
 *
 *   <Card>
 *     <Card.Header><h3>Order #1024</h3><Badge>Shipped</Badge></Card.Header>
 *     <Card.Body>…</Card.Body>
 *     <Card.Footer><Button>Track</Button></Card.Footer>
 *   </Card>
 *
 * Mechanically the sub-components are ordinary components attached as static properties on
 * the parent function (`Card.Header = CardHeader`). That is purely an ergonomic/namespacing
 * move — it signals the relationship and makes it one import. Note this Card deliberately
 * does NOT use context: the parts share no state, only visual language, so context would be
 * ceremony with no payoff. `Tabs` is the case where the shared state genuinely requires it.
 */

export type CardProps = ComponentPropsWithRef<'div'>;

function CardRoot({ className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs',
        'transition-colors duration-150',
        'dark:border-slate-800 dark:bg-slate-900',
        className,
      )}
      {...props}
    />
  );
}

export type CardHeaderProps = ComponentPropsWithRef<'div'>;

function CardHeader({ className, ...props }: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4',
        'dark:border-slate-800',
        className,
      )}
      {...props}
    />
  );
}

export type CardBodyProps = ComponentPropsWithRef<'div'>;

function CardBody({ className, ...props }: CardBodyProps) {
  return <div className={cn('px-5 py-4', className)} {...props} />;
}

export type CardFooterProps = ComponentPropsWithRef<'div'>;

function CardFooter({ className, ...props }: CardFooterProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/60 px-5 py-3',
        'dark:border-slate-800 dark:bg-slate-950/40',
        className,
      )}
      {...props}
    />
  );
}

// Named exports too, so consumers can `import { CardHeader }` and so React DevTools shows
// real component names rather than "Anonymous".
export { CardHeader, CardBody, CardFooter };

export const Card = Object.assign(CardRoot, {
  Header: CardHeader,
  Body: CardBody,
  Footer: CardFooter,
});
