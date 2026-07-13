import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { Button } from './Button';
import { Input } from './Input';
import { Modal } from './Modal';

const meta = {
  title: 'UI/Modal',
  component: Modal,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A focus-trapping, scroll-locking, portalled dialog. The classic interview build — and the one most implementations get wrong.',
          '',
          '### Why a portal',
          '',
          'A modal must sit above everything, and rendered in place it is at the mercy of every ancestor it happens to have:',
          '',
          '- **`overflow: hidden`** on any ancestor clips it. A modal opened from inside a scrollable card gets its bottom half cut off.',
          '- Any ancestor with **`transform`, `filter`, `opacity < 1`, `will-change`, `contain`**, or a `z-index` on a positioned element creates a new **stacking context**. Inside one, `z-index: 9999` means "9999 *among my siblings*" — it cannot climb out. Your modal renders faithfully at 9999 and still sits behind the sticky header, and raising the number will never fix it, because the ceiling is the parent\'s.',
          '- **`position: fixed` is not an escape hatch either** — a transformed ancestor makes fixed positioning resolve against *that ancestor* instead of the viewport.',
          '',
          '`createPortal` renders the nodes as a direct child of `<body>`, where none of those ancestors exist.',
          '',
          '### The part that surprises people',
          '',
          'The portal moves the nodes in the **DOM tree** only. In the **React tree** the component is still exactly where you wrote it. So context flows in normally (theme, router, form providers all work) — and **events bubble along the React tree, not the DOM tree**. A click inside a modal portalled to `<body>` will fire the `onClick` of the React ancestor the `<Modal>` is nested under, even though there is no DOM path between them. Open a modal from inside a clickable card, and clicking the modal\'s OK button also "clicks the card". React synthesises this deliberately — a portal should behave like a normal child — and it is the most frequently-asked portal gotcha.',
          '',
          '### Focus management',
          '',
          '- On open: `document.activeElement` is saved, then focus moves to the first focusable node inside the dialog (falling back to the panel itself, which carries `tabIndex={-1}` for exactly that case). If focus stayed on the trigger behind the backdrop, the user\'s next Tab would walk straight into the page they were supposed to be blocked from.',
          '- **Tab and Shift+Tab cycle within the dialog.** `aria-modal="true"` tells a *screen reader* to ignore the rest of the page, but it does **nothing** to the browser\'s tab order — a sighted keyboard user would still Tab out of the dialog and into content they cannot see. The trap must be written by hand.',
          '- **On close, focus is restored to the saved element.** Skipping this is the single most common modal bug: when the dialog unmounts, the focused element goes with it and the browser resets focus to `<body>` — so the keyboard user who pressed "Edit address" halfway down a long checkout is silently teleported to the top of the document, with nothing on screen telling them it happened. Restoring focus makes the dialog a round trip.',
          '',
          '### Scroll lock',
          '',
          'Done in **`useLayoutEffect`**, not `useEffect`. `useEffect` runs *after paint*, so the dialog would be painted once with the page still scrollable, and because locking scroll removes the scrollbar gutter, the whole page visibly jumps sideways a frame later. `useLayoutEffect` runs synchronously before paint, so the first frame the user sees is already correct. That is the rule: layout effects are for DOM mutations whose intermediate state would be *visible*.',
          '',
          'The previous `overflow` value is **saved and restored**, not blindly reset to `\'\'`. If a Drawer opens a Modal, resetting on the Modal\'s close would unlock the page while the Drawer is still open. Body padding is also compensated by the scrollbar width, or every fixed header on the page shifts ~15px right when a modal opens.',
          '',
          '### Backdrop',
          '',
          'The backdrop is a **sibling** of the panel, not its parent. Nested, every click on the panel would also be a click on the backdrop and we would need `stopPropagation()` on the panel to stop it closing. As siblings, "click the backdrop" is literally that — no propagation games.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    isOpen: { control: 'boolean', description: 'Controlled — the modal owns no open/closed state.' },
    onClose: { control: false, description: 'Fired by Escape, the backdrop, and the close button.' },
    title: { control: 'text', description: 'Wired to `aria-labelledby`. A dialog must have a name.' },
    description: { control: 'text', description: 'Wired to `aria-describedby`.' },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    footer: { control: false, description: 'Right-aligned action row.' },
  },
  args: {
    isOpen: false,
    onClose: () => {},
    title: 'Remove from cart?',
    description: 'This will remove Sony WH-1000XM5 from your cart.',
    size: 'md',
  },
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every story drives the modal from real state — an `isOpen` control alone cannot show the close path. */
function ModalDemo({
  size = 'md',
  withForm = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  withForm?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex min-h-40 flex-col items-start gap-4">
      <Button onClick={() => setIsOpen(true)}>Open modal</Button>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Open it, then press <kbd>Tab</kbd> repeatedly — focus never leaves the dialog. Press{' '}
        <kbd>Escape</kbd> and watch focus land back on this button.
      </p>

      <Modal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        size={size}
        title={withForm ? 'Edit delivery address' : 'Remove from cart?'}
        description={
          withForm
            ? 'Changes apply to this order only.'
            : 'This will remove Sony WH-1000XM5 from your cart.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button variant={withForm ? 'primary' : 'danger'} onClick={() => setIsOpen(false)}>
              {withForm ? 'Save address' : 'Remove'}
            </Button>
          </>
        }
      >
        {withForm ? (
          <div className="flex flex-col gap-4">
            <Input label="Full name" defaultValue="Ada Lovelace" />
            <Input label="Street" defaultValue="12 Analytical Engine Lane" />
            <Input label="City" defaultValue="Bengaluru" />
          </div>
        ) : (
          <p>You can add it back at any time — we will keep it in your wishlist.</p>
        )}
      </Modal>
    </div>
  );
}

export const Default: Story = {
  render: () => <ModalDemo />,
};

export const Small: Story = {
  render: () => <ModalDemo size="sm" />,
};

export const Large: Story = {
  render: () => <ModalDemo size="lg" />,
};

export const WithForm: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'On open, focus lands on the first focusable element — here, the first input — so a keyboard user can start typing immediately.',
      },
    },
  },
  render: () => <ModalDemo size="md" withForm />,
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Automated proof of the three behaviours that matter: the dialog opens with a correct accessible name, **Escape closes it**, and **focus is restored to the trigger**. Watch the interactions panel.',
      },
    },
  },
  render: () => <ModalDemo />,
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: /open modal/i });

    await step('Open the modal from the keyboard', async () => {
      trigger.focus();
      await userEvent.keyboard('{Enter}');

      // Queried from `screen`, not `canvas`: the modal is portalled to document.body and so
      // lives *outside* canvasElement. This is the DOM-tree/React-tree split, made concrete.
      const dialog = await screen.findByRole('dialog');
      await expect(dialog).toBeInTheDocument();
      // A dialog without an accessible name announces as an anonymous "dialog".
      await expect(dialog).toHaveAccessibleName('Remove from cart?');
      await expect(dialog).toHaveAttribute('aria-modal', 'true');
    });

    await step('Focus has moved inside the dialog', async () => {
      const dialog = screen.getByRole('dialog');
      await expect(dialog.contains(document.activeElement)).toBe(true);
    });

    await step('Escape closes it, and focus returns to the trigger', async () => {
      await userEvent.keyboard('{Escape}');
      await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      // The whole point of focus restoration: the user is put back where they left from,
      // not dumped at the top of the document.
      await expect(trigger).toHaveFocus();
    });
  },
};
