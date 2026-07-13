import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Drawer } from './Drawer';
import { Price } from './Price';
import { QuantityStepper } from './QuantityStepper';

const meta = {
  title: 'UI/Drawer',
  component: Drawer,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A slide-in panel. Used for the cart (`side="right"`) and the mobile filter sheet (`side="left"`).',
          '',
          '**A Drawer is a Modal that arrives from the side** — and that is not a joke, it is the design. Both are `role="dialog"` + `aria-modal="true"`; both must trap focus, close on Escape, lock body scroll, restore focus to their trigger, and portal out to `<body>` to escape ancestor stacking contexts.',
          '',
          'All of that lives in a single shared hook, **`useDialogA11y`**, which Modal and Drawer both consume. The only thing `Drawer.tsx` adds is the geometry.',
          '',
          '**Why sharing it matters:** a cart drawer that forgets focus restoration is exactly as broken as a modal that does — and duplicated a11y machinery is precisely the kind of code that gets fixed in one component and quietly left broken in the other. One implementation, one place to get it right.',
          '',
          'See the **Modal** docs for the full write-up on the portal, the stacking-context problem, the events-bubble-through-the-React-tree gotcha, and why the scroll lock runs in `useLayoutEffect` and restores the *previous* `overflow` value rather than blindly clearing it. Every word of it applies here identically.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    isOpen: { control: 'boolean', description: 'Controlled.' },
    onClose: { control: false, description: 'Fired by Escape, the backdrop, and the close button.' },
    title: { control: 'text', description: 'Wired to `aria-labelledby`.' },
    description: { control: 'text', description: 'Wired to `aria-describedby`.' },
    side: { control: 'radio', options: ['left', 'right'], description: 'Which edge it slides in from.' },
    footer: { control: false, description: 'Sticky footer — the cart subtotal lives here.' },
  },
  args: { isOpen: false, onClose: () => {}, title: 'Your cart', side: 'right' },
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

function CartDrawerDemo({ side = 'right' as const }) {
  const [isOpen, setIsOpen] = useState(false);
  const [qty, setQty] = useState(1);

  return (
    <div className="flex min-h-40 flex-col items-start gap-4">
      <Button onClick={() => setIsOpen(true)}>Open cart</Button>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Tab through the panel — focus cycles inside it. Escape returns focus to this button.
      </p>

      <Drawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        side={side}
        title="Your cart"
        description="2 items"
        footer={
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Subtotal</span>
              <Price value={26990 * qty} size="md" />
            </div>
            <Button fullWidth size="lg">Checkout</Button>
          </div>
        }
      >
        <ul className="flex flex-col gap-4">
          <li className="flex items-center gap-3">
            <div className="size-16 shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800" />
            <div className="flex flex-1 flex-col gap-1.5">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Sony WH-1000XM5
              </p>
              <Price value={26990} compareAt={34990} size="sm" />
              <QuantityStepper
                value={qty}
                onChange={setQty}
                itemLabel="Sony WH-1000XM5"
                max={5}
              />
            </div>
          </li>
        </ul>
      </Drawer>
    </div>
  );
}

export const CartDrawer: Story = {
  render: () => <CartDrawerDemo />,
};

/** Named components, not inline arrows — an anonymous arrow is not a React component, so
 *  hooks inside one are fragile. Same reason the cart demo above is a named function. */
function FilterDrawerDemo() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex min-h-40 flex-col items-start gap-4">
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        Filters
      </Button>

      <Drawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        side="left"
        title="Filters"
        description="Narrow down 248 products"
        footer={
          <div className="flex gap-2">
            <Button variant="outline" fullWidth onClick={() => setIsOpen(false)}>
              Clear all
            </Button>
            <Button fullWidth onClick={() => setIsOpen(false)}>
              Show results
            </Button>
          </div>
        }
      >
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Brand
          </legend>
          <Checkbox label="Sony" description="128 products" defaultChecked />
          <Checkbox label="Bose" description="64 products" />
          <Checkbox label="Sennheiser" description="41 products" />
        </fieldset>
      </Drawer>
    </div>
  );
}

function EmptyCartDemo() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex min-h-40 flex-col items-start gap-4">
      <Button onClick={() => setIsOpen(true)}>Open empty cart</Button>

      <Drawer isOpen={isOpen} onClose={() => setIsOpen(false)} title="Your cart">
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Your cart is empty.
        </p>
      </Drawer>
    </div>
  );
}

export const LeftSide: Story = {
  parameters: {
    docs: {
      description: {
        story: 'The mobile filter sheet. Identical machinery, opposite edge.',
      },
    },
  },
  render: () => <FilterDrawerDemo />,
};

export const EmptyCart: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A drawer with no focusable content in its body. Focus still lands inside — on the close button — and the panel itself carries `tabIndex={-1}` as the final fallback.',
      },
    },
  },
  render: () => <EmptyCartDemo />,
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Proves the Drawer inherits the full Modal contract from `useDialogA11y`: named dialog, `aria-modal`, Escape to close, focus restored to the trigger.',
      },
    },
  },
  render: () => <CartDrawerDemo />,
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: /open cart/i });

    await step('Open the drawer', async () => {
      trigger.focus();
      await userEvent.keyboard('{Enter}');

      // Portalled to document.body, so query from `screen` rather than the canvas.
      const dialog = await screen.findByRole('dialog');
      await expect(dialog).toHaveAccessibleName('Your cart');
      await expect(dialog).toHaveAttribute('aria-modal', 'true');
      await expect(dialog.contains(document.activeElement)).toBe(true);
    });

    await step('Escape closes it and restores focus', async () => {
      await userEvent.keyboard('{Escape}');
      await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await expect(trigger).toHaveFocus();
    });
  },
};
