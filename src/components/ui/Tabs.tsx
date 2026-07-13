import { createContext, useContext, useId, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Compound component + context.
 *
 * `Card` is compound *without* context because its parts share nothing but visual language.
 * `Tabs` is the case that justifies the extra machinery: `Tabs.Tab` needs to know which tab
 * is active, `Tabs.Panel` needs to know whether to render, and both need a shared id prefix
 * to wire `aria-controls`/`aria-labelledby` together. The alternative is prop-drilling
 * `value`/`onChange`/`baseId` through every child at every call site — which means the
 * consumer has to hand-maintain the very wiring the component exists to hide.
 *
 * Context makes the public API just:
 *
 *   <Tabs defaultValue="reviews">
 *     <Tabs.List>
 *       <Tabs.Tab value="details">Details</Tabs.Tab>
 *       <Tabs.Tab value="reviews">Reviews</Tabs.Tab>
 *     </Tabs.List>
 *     <Tabs.Panel value="details">…</Tabs.Panel>
 *     <Tabs.Panel value="reviews">…</Tabs.Panel>
 *   </Tabs>
 *
 * …and the ARIA relationships are an invariant of the component, not of the caller.
 */

interface TabsContextValue {
  value: string;
  setValue: (value: string) => void;
  baseId: string;
  /** Registered in DOM order so arrow keys know what "next tab" means. */
  registerTab: (value: string) => void;
  orderedValues: React.RefObject<string[]>;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(component: string) {
  const context = useContext(TabsContext);
  // Failing loudly here turns "aria-controls is undefined and nothing works" — a bug you
  // find in an a11y audit six months later — into an error at first render.
  if (!context) {
    throw new Error(`<Tabs.${component}> must be rendered inside a <Tabs> provider.`);
  }
  return context;
}

export interface TabsProps extends Omit<ComponentPropsWithRef<'div'>, 'onChange'> {
  /** Uncontrolled starting tab. */
  defaultValue?: string;
  /** Controlled value. Supply with `onValueChange`. */
  value?: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
}

function TabsRoot({
  defaultValue = '',
  value: controlledValue,
  onValueChange,
  className,
  children,
  ...props
}: TabsProps) {
  const baseId = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const orderedValues = useRef<string[]>([]);

  // Standard controlled/uncontrolled duality: the presence of `value` decides who owns the
  // state. This lets `<Tabs defaultValue="a">` just work, while a consumer that needs the
  // active tab in the URL can drive it from a search param instead.
  const isControlled = controlledValue !== undefined;
  const value = isControlled ? controlledValue : uncontrolledValue;

  const setValue = (next: string) => {
    if (!isControlled) setUncontrolledValue(next);
    onValueChange?.(next);
  };

  const registerTab = (tabValue: string) => {
    if (!orderedValues.current.includes(tabValue)) orderedValues.current.push(tabValue);
  };

  return (
    <TabsContext.Provider value={{ value, setValue, baseId, registerTab, orderedValues }}>
      <div className={cn('flex flex-col gap-4', className)} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export type TabsListProps = ComponentPropsWithRef<'div'>;

function TabsList({ className, children, ...props }: TabsListProps) {
  return (
    <div
      // `role="tablist"` is what makes a screen reader say "tab list, 3 items" and switch the
      // user into the tabs interaction model, where they expect arrows (not Tab) to move
      // between the options.
      role="tablist"
      className={cn(
        'flex items-center gap-1 border-b border-slate-200 dark:border-slate-800',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface TabProps extends Omit<ComponentPropsWithRef<'button'>, 'value'> {
  value: string;
}

function Tab({ value, className, children, disabled, ...props }: TabProps) {
  const { value: active, setValue, baseId, registerTab, orderedValues } = useTabsContext('Tab');
  const isActive = value === active;

  registerTab(value);

  /**
   * ROVING TABINDEX — why only the active tab is tabbable.
   *
   * The naive implementation leaves every tab in the tab order. On a product page with a
   * 6-tab strip, a keyboard user now has to press Tab six times just to get *past* the tabs
   * to the content. Multiply that by every tabbed widget on the page and the keyboard
   * experience degrades into an endurance test.
   *
   * WAI-ARIA's answer is the roving tabindex: the widget as a whole is ONE tab stop.
   *   - the active tab has `tabIndex={0}` — it is what Tab lands on,
   *   - every other tab has `tabIndex={-1}` — focusable by script, skipped by Tab.
   * Once inside, Arrow keys move between the tabs, and the tabindex "roves" with the
   * selection. So Tab means "move to the next *widget*" and arrows mean "move within this
   * widget" — which is exactly the mental model users already have from native <select>,
   * radio groups and menus.
   *
   * The `.focus()` call is essential: changing tabIndex alone does not move focus, and a
   * user who arrows to a new tab but leaves focus behind on the old one gets a widget where
   * the next arrow press does nothing.
   */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const values = orderedValues.current;
    const currentIndex = values.indexOf(value);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (currentIndex + 1) % values.length;
        break;
      case 'ArrowLeft':
        // `+ length` before the modulo: JS's % keeps the sign, so -1 % 3 is -1, not 2.
        nextIndex = (currentIndex - 1 + values.length) % values.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = values.length - 1;
        break;
      default:
        return;
    }

    // Home/End would otherwise scroll the page to the top/bottom underneath the user.
    event.preventDefault();

    const nextValue = values[nextIndex];
    if (nextValue === undefined) return;

    setValue(nextValue);
    // The panel re-renders and the newly-active tab gets tabIndex={0}; move the browser's
    // focus to match, or focus is stranded on a now-untabbable element.
    document.getElementById(`${baseId}-tab-${nextValue}`)?.focus();
  };

  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      // `aria-selected` — NOT `aria-current`. In the tabs pattern this is the property AT
      // reads to announce "selected", and it is what distinguishes the active tab from the
      // merely-focused one.
      aria-selected={isActive}
      // Points at the panel this tab reveals, so a screen-reader user can jump straight from
      // the tab to its content without hunting for it in the DOM.
      aria-controls={`${baseId}-panel-${value}`}
      tabIndex={isActive ? 0 : -1}
      disabled={disabled}
      onClick={() => setValue(value)}
      onKeyDown={handleKeyDown}
      className={cn(
        '-mb-px border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap',
        'transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
        'disabled:pointer-events-none disabled:opacity-40',
        isActive
          ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
          : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface TabPanelProps extends Omit<ComponentPropsWithRef<'div'>, 'value'> {
  value: string;
}

function TabPanel({ value, className, children, ...props }: TabPanelProps) {
  const { value: active, baseId } = useTabsContext('Panel');
  if (value !== active) return null;

  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      // The other half of the `aria-controls` relationship: the panel is *labelled by* its
      // tab, so entering the panel announces "Reviews, tab panel" rather than a nameless region.
      aria-labelledby={`${baseId}-tab-${value}`}
      // The panel itself is a tab stop. Its content may be non-interactive prose, and without
      // this a keyboard user tabbing off the tab strip skips the content entirely and lands
      // on whatever comes after the widget — they can select a tab but never reach what it
      // revealed. WAI-ARIA requires tabIndex={0} on a panel with no focusable children.
      tabIndex={0}
      className={cn(
        'rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export { TabsList, Tab, TabPanel };

export const Tabs = Object.assign(TabsRoot, {
  List: TabsList,
  Tab,
  Panel: TabPanel,
});
