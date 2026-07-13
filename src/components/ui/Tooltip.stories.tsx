import type { Meta, StoryObj } from '@storybook/react-vite';
import { Info } from 'lucide-react';
import { Button } from './Button';
import { Tooltip } from './Tooltip';

const meta = {
  title: 'UI/Tooltip',
  component: Tooltip,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A hint attached to a control. Triggered by **hover AND focus** — and the focus half is the entire point of this component.',
          '',
          '### Why focus matters',
          '',
          '**A hover-only tooltip does not exist for a keyboard user.** They Tab to the icon button, the tooltip never fires, and the button\'s only explanation is information they can never reach. It is functionally invisible to them — and to anyone using a switch, a screen reader, or voice control. It is also invisible on touch, where there is no hover at all.',
          '',
          'WCAG 2.1.1 is unambiguous: anything achievable with a pointer must be achievable from the keyboard, and that includes revealing a hint. Adding `onFocus`/`onBlur` alongside `onMouseEnter`/`onMouseLeave` is the whole fix, it costs two lines, and **omitting it is the single most common bug in tooltip implementations**.',
          '',
          '### The other decisions',
          '',
          '- **`aria-describedby`, not `aria-labelledby`.** A tooltip *supplements* the trigger\'s name; it does not replace it. On a button already labelled "Add to wishlist", a tooltip saying "Saved items sync across devices" is a **description**. Using `labelledby` would silently rename the button and destroy its real label.',
          '- **Which means a tooltip must never be an icon-only button\'s sole accessible name.** A description is not guaranteed to be announced by every screen reader in every mode. The button still needs its own `aria-label`; the tooltip is a bonus, not a substitute. Every example below follows that rule.',
          '- **`role="tooltip"`** tells AT this is a hint attached to something else rather than a stray paragraph. Paired with `aria-describedby`, it is read after the trigger: *"Add to wishlist, button, Saved items sync across devices."*',
          '- **Escape dismisses it** without moving focus — WCAG 1.4.13 ("Content on Hover or Focus") requires a dismissal that does not force the user to move the pointer or lose their place. A tooltip covering the thing you were reading, with no way out, is a real trap for a magnifier user.',
          '- **`pointer-events-none`** on the bubble, so it cannot sit between the cursor and the trigger and cause a mouseleave/mouseenter flicker loop.',
          '- The trigger is **cloned, not wrapped**, so the tooltip adds no DOM node between the caller\'s layout and their button — and existing handlers on the trigger are *composed with*, not clobbered.',
          '',
          '> **Try it:** click into the canvas and press Tab. Every tooltip below appears on focus.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    content: { control: 'text', description: 'Short hint text. This is a hint, not documentation.' },
    side: { control: 'radio', options: ['top', 'bottom', 'left', 'right'] },
    children: { control: false, description: 'Exactly one focusable element. It is cloned.' },
  },
  args: {
    content: 'Saved items sync across all your devices.',
    side: 'top',
    children: <Button variant="outline">Add to wishlist</Button>,
  },
  decorators: [(Story) => <div className="flex min-h-32 items-center justify-center"><Story /></div>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllSides: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-8 p-12">
      <Tooltip content="Appears above" side="top">
        <Button variant="outline" size="sm">Top</Button>
      </Tooltip>
      <Tooltip content="Appears below" side="bottom">
        <Button variant="outline" size="sm">Bottom</Button>
      </Tooltip>
      <Tooltip content="Appears to the left" side="left">
        <Button variant="outline" size="sm">Left</Button>
      </Tooltip>
      <Tooltip content="Appears to the right" side="right">
        <Button variant="outline" size="sm">Right</Button>
      </Tooltip>
    </div>
  ),
};

export const OnAnIconButton: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Note the button still carries its **own** `aria-label="About delivery estimates"`. The tooltip is `aria-describedby` — supplementary. If the tooltip were the only name, a screen reader in some modes would announce nothing but "button".',
      },
    },
  },
  render: () => (
    <Tooltip content="Estimates assume the item is in stock at your nearest warehouse.">
      <button
        type="button"
        aria-label="About delivery estimates"
        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-slate-800"
      >
        <Info aria-hidden="true" className="size-4" />
      </button>
    </Tooltip>
  ),
};

export const KeyboardAccessible: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The whole point. Click the canvas, then press <kbd>Tab</kbd> — the tooltip appears on focus, with no mouse involved. Press <kbd>Escape</kbd> to dismiss it without losing your place.',
      },
    },
  },
  render: () => (
    <div className="flex items-center gap-3">
      <Button variant="ghost" size="sm">Before</Button>
      <Tooltip content="This appeared because you focused the button — no mouse needed.">
        <Button>Tab to me</Button>
      </Tooltip>
      <Button variant="ghost" size="sm">After</Button>
    </div>
  ),
};

export const LongContent: Story = {
  args: {
    content: 'Free returns within 30 days. Opened electronics can be returned within 14 days if faulty.',
    children: <Button variant="outline">Returns policy</Button>,
  },
  parameters: {
    docs: {
      description: {
        story:
          'The bubble wraps at `max-w-56`. If your hint needs more than about two lines it is no longer a tooltip — use a Popover or inline text, because tooltip content cannot be scrolled or selected.',
      },
    },
  },
};
