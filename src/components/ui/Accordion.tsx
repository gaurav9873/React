import { createContext, useContext, useId, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The WAI-ARIA *disclosure* pattern, composed. An accordion is nothing more than a stack of
 * disclosures that optionally know about each other.
 *
 * Worth being precise about, because accordions get mistaken for tabs: they are NOT the same
 * widget. Tabs are mutually exclusive views of one region and get arrow-key navigation and a
 * roving tabindex. Disclosures are independent show/hide toggles — each header stays a normal
 * tab stop, arrow keys are optional, and (unless `allowMultiple` is false) several can be
 * open at once. Using `role="tab"` here would promise a keyboard model we do not implement.
 * So: plain <button aria-expanded>, no roles invented.
 */

interface AccordionContextValue {
  openItems: string[];
  toggle: (value: string) => void;
  baseId: string;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

function useAccordionContext(component: string) {
  const context = useContext(AccordionContext);
  if (!context) {
    throw new Error(`<Accordion.${component}> must be rendered inside an <Accordion> provider.`);
  }
  return context;
}

export interface AccordionProps extends ComponentPropsWithRef<'div'> {
  /** Item values open on first render. */
  defaultOpen?: string[];
  /** When false (the default), opening one item closes the others. */
  allowMultiple?: boolean;
  children: ReactNode;
}

function AccordionRoot({
  defaultOpen = [],
  allowMultiple = false,
  className,
  children,
  ...props
}: AccordionProps) {
  const baseId = useId();
  const [openItems, setOpenItems] = useState<string[]>(defaultOpen);

  const toggle = (value: string) => {
    setOpenItems((current) => {
      const isOpen = current.includes(value);
      if (isOpen) return current.filter((item) => item !== value);
      // Single-open mode replaces rather than appends — the array is the source of truth
      // either way, which keeps the two modes from needing two different state shapes.
      return allowMultiple ? [...current, value] : [value];
    });
  };

  return (
    <AccordionContext.Provider value={{ openItems, toggle, baseId }}>
      <div
        className={cn(
          'divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200',
          'bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

export interface AccordionItemProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  value: string;
  /** The clickable header. Kept as a prop rather than a slot: it is always a button. */
  title: ReactNode;
  children: ReactNode;
  disabled?: boolean;
}

function AccordionItem({
  value,
  title,
  children,
  disabled = false,
  className,
  ...props
}: AccordionItemProps) {
  const { openItems, toggle, baseId } = useAccordionContext('Item');
  const isOpen = openItems.includes(value);
  const triggerId = `${baseId}-trigger-${value}`;
  const panelId = `${baseId}-panel-${value}`;

  return (
    <div className={cn('bg-inherit', className)} {...props}>
      <h3 className="flex">
        {/*
          The heading wrapper is not decoration. Screen-reader users navigate long pages by
          jumping heading to heading (the "h" key in NVDA/JAWS); if the accordion's sections
          are not headings, an FAQ page becomes one undifferentiated blob with no outline.
          The <button> lives *inside* the <h3> — that keeps the heading semantics and the
          button semantics both intact. Putting role="heading" on the button itself would
          make it a heading OR a button, not both.
        */}
        <button
          type="button"
          id={triggerId}
          // The entire disclosure pattern, in one attribute. `aria-expanded` is what makes a
          // screen reader announce "collapsed" / "expanded" — without it the user presses a
          // button, content appears somewhere below, and they are told nothing at all.
          aria-expanded={isOpen}
          // Names the region this button controls, so the relationship survives even though
          // the panel is a DOM sibling rather than a child.
          aria-controls={panelId}
          disabled={disabled}
          onClick={() => toggle(value)}
          className={cn(
            'flex flex-1 items-center justify-between gap-3 px-5 py-4 text-left',
            'text-sm font-medium text-slate-900 transition-colors',
            'hover:bg-slate-50',
            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
            'disabled:pointer-events-none disabled:opacity-40',
            'dark:text-slate-100 dark:hover:bg-slate-800/50',
          )}
        >
          {title}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 shrink-0 text-slate-400 transition-transform duration-200',
              isOpen && 'rotate-180',
            )}
          />
        </button>
      </h3>

      {/*
        Unmounted rather than hidden with CSS when closed. `display:none` would also work for
        a11y (hidden content is correctly removed from the a11y tree and the tab order), but
        unmounting means a closed panel's effects, subscriptions and network requests are not
        running. The trade-off is losing internal state on collapse; for FAQ/spec content that
        is exactly what you want, and it is why `hidden` is the better choice for a panel
        holding a half-filled form.
      */}
      {isOpen && (
        <div
          id={panelId}
          role="region"
          // A landmark region needs a name, and the trigger already has the right words.
          aria-labelledby={triggerId}
          className="px-5 pt-0 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export { AccordionItem };

export const Accordion = Object.assign(AccordionRoot, {
  Item: AccordionItem,
});
