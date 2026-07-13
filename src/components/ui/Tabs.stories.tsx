import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Tabs } from './Tabs';

const meta = {
  title: 'UI/Tabs',
  component: Tabs,
  subcomponents: { 'Tabs.List': Tabs.List, 'Tabs.Tab': Tabs.Tab, 'Tabs.Panel': Tabs.Panel },
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The full WAI-ARIA tabs pattern, built as a **compound component with context**.',
          '',
          '### Why context here, but not in Card',
          '',
          '`Card` is compound *without* context because its parts share nothing but visual language. `Tabs` is the case that justifies the machinery: `Tabs.Tab` needs to know which tab is active, `Tabs.Panel` needs to know whether to render, and both need a shared id prefix to wire `aria-controls` ⟷ `aria-labelledby` together. The alternative is prop-drilling `value` / `onChange` / `baseId` through every child at every call site — which forces the *consumer* to hand-maintain the exact ARIA wiring the component exists to hide. With context, the ARIA relationships are an invariant of the component, not a thing the caller can forget.',
          '',
          '### Roving tabindex — why only the active tab is tabbable',
          '',
          'The naive implementation leaves every tab in the tab order. On a 6-tab product page, a keyboard user then has to press <kbd>Tab</kbd> six times just to get *past* the tab strip to the content. Multiply that across every tabbed widget on a page and the keyboard experience degrades into an endurance test.',
          '',
          'WAI-ARIA\'s answer is the **roving tabindex**: the whole widget is **one tab stop**.',
          '',
          '- the active tab has `tabIndex={0}` — it is what <kbd>Tab</kbd> lands on;',
          '- every other tab has `tabIndex={-1}` — focusable by script, skipped by <kbd>Tab</kbd>.',
          '',
          'Once inside, <kbd>←</kbd> <kbd>→</kbd> <kbd>Home</kbd> <kbd>End</kbd> move between tabs and the `tabIndex={0}` "roves" with the selection. So <kbd>Tab</kbd> means *"move to the next widget"* and arrows mean *"move within this widget"* — exactly the mental model users already have from native `<select>`, radio groups and menus.',
          '',
          'The `.focus()` call after an arrow key is essential: changing `tabIndex` does not move focus, and a user who arrows to a new tab but leaves focus stranded on the old (now `tabIndex={-1}`) one finds the next arrow press does nothing at all.',
          '',
          '### The rest of the ARIA',
          '',
          '- `role="tablist"` / `role="tab"` / `role="tabpanel"` — this is what switches a screen reader into the tabs interaction model, so the user *expects* arrows rather than Tab.',
          '- **`aria-selected`, not `aria-current`** — in the tabs pattern this is the property AT reads to announce "selected", and it distinguishes the active tab from the merely-focused one.',
          '- `aria-controls` on the tab and `aria-labelledby` on the panel are the two halves of the same relationship.',
          '- **The panel has `tabIndex={0}`.** Its content is often non-interactive prose; without it, a keyboard user tabbing off the tab strip skips the content entirely and lands on whatever comes after the widget — able to select a tab but never to reach what it revealed.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    defaultValue: { control: 'text', description: 'Uncontrolled starting tab.' },
    value: { control: false, description: 'Controlled value — pair with `onValueChange`.' },
    onValueChange: { control: false, description: 'Fires on click and on arrow-key navigation.' },
  },
  args: { defaultValue: 'details', children: null },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

const PANEL = 'text-sm leading-relaxed text-slate-600 dark:text-slate-400';

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="details" className="max-w-xl">
      <Tabs.List>
        <Tabs.Tab value="details">Details</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tabs.Tab value="reviews">Reviews</Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="details" className={PANEL}>
        Industry-leading noise cancellation with two processors controlling eight microphones.
        Crystal-clear hands-free calling and up to 30 hours of battery life.
      </Tabs.Panel>
      <Tabs.Panel value="specs" className={PANEL}>
        <dl className="grid grid-cols-2 gap-2">
          <dt className="font-medium text-slate-900 dark:text-slate-100">Driver</dt>
          <dd>30mm carbon fibre</dd>
          <dt className="font-medium text-slate-900 dark:text-slate-100">Battery</dt>
          <dd>30 hours (NC on)</dd>
          <dt className="font-medium text-slate-900 dark:text-slate-100">Weight</dt>
          <dd>250g</dd>
        </dl>
      </Tabs.Panel>
      <Tabs.Panel value="reviews" className={PANEL}>
        1,284 reviews · 4.6 average.
      </Tabs.Panel>
    </Tabs>
  ),
};

export const WithDisabledTab: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A disabled tab is skipped by Tab (it is `disabled`) but still occupies a slot in the arrow-key order — WAI-ARIA permits either, and keeping it navigable means a screen-reader user can still discover that the tab exists and is unavailable.',
      },
    },
  },
  render: () => (
    <Tabs defaultValue="details" className="max-w-xl">
      <Tabs.List>
        <Tabs.Tab value="details">Details</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tabs.Tab value="qa" disabled>
          Q&amp;A (coming soon)
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="details" className={PANEL}>Details panel.</Tabs.Panel>
      <Tabs.Panel value="specs" className={PANEL}>Specifications panel.</Tabs.Panel>
      <Tabs.Panel value="qa" className={PANEL}>Not yet available.</Tabs.Panel>
    </Tabs>
  ),
};

export const ManyTabs: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Six tabs — and still exactly **one** tab stop, thanks to the roving tabindex. Without it, reaching the panel content from the keyboard would cost six Tab presses.',
      },
    },
  },
  render: () => (
    <Tabs defaultValue="t1" className="max-w-2xl">
      <Tabs.List>
        {['Details', 'Specs', 'Reviews', 'Shipping', 'Returns', 'Warranty'].map((label, i) => (
          <Tabs.Tab key={label} value={`t${i + 1}`}>
            {label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {['Details', 'Specs', 'Reviews', 'Shipping', 'Returns', 'Warranty'].map((label, i) => (
        <Tabs.Panel key={label} value={`t${i + 1}`} className={PANEL}>
          {label} panel content.
        </Tabs.Panel>
      ))}
    </Tabs>
  ),
};

/** Named, so it is a real component and its hooks are safe. See Rating.stories for why. */
function ControlledTabsDemo() {
  const [tab, setTab] = useState('reviews');

  return (
    <div className="flex max-w-xl flex-col gap-3">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Active tab (owned by the parent): <code className="font-mono">{tab}</code>
      </p>
      <Tabs value={tab} onValueChange={setTab}>
        <Tabs.List>
          <Tabs.Tab value="details">Details</Tabs.Tab>
          <Tabs.Tab value="reviews">Reviews</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="details" className={PANEL}>Details panel.</Tabs.Panel>
        <Tabs.Panel value="reviews" className={PANEL}>Reviews panel.</Tabs.Panel>
      </Tabs>
    </div>
  );
}

export const Controlled: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Pass `value` + `onValueChange` to drive the active tab from outside — a URL search param, for instance, so a deep link to `?tab=reviews` works.',
      },
    },
  },
  render: () => <ControlledTabsDemo />,
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Automated proof of the roving tabindex and the full arrow-key contract: → / ← wrap around, Home / End jump to the ends, and only the active tab is ever `tabIndex={0}`.',
      },
    },
  },
  render: () => (
    <Tabs defaultValue="details" className="max-w-xl">
      <Tabs.List>
        <Tabs.Tab value="details">Details</Tabs.Tab>
        <Tabs.Tab value="specs">Specifications</Tabs.Tab>
        <Tabs.Tab value="reviews">Reviews</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="details" className={PANEL}>Details panel.</Tabs.Panel>
      <Tabs.Panel value="specs" className={PANEL}>Specifications panel.</Tabs.Panel>
      <Tabs.Panel value="reviews" className={PANEL}>Reviews panel.</Tabs.Panel>
    </Tabs>
  ),
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const details = canvas.getByRole('tab', { name: 'Details' });
    const specs = canvas.getByRole('tab', { name: 'Specifications' });
    const reviews = canvas.getByRole('tab', { name: 'Reviews' });

    await step('Roving tabindex: exactly one tab is tabbable', async () => {
      await expect(details).toHaveAttribute('tabindex', '0');
      await expect(specs).toHaveAttribute('tabindex', '-1');
      await expect(reviews).toHaveAttribute('tabindex', '-1');
      await expect(details).toHaveAttribute('aria-selected', 'true');
    });

    await step('ArrowRight moves selection AND focus', async () => {
      details.focus();
      await userEvent.keyboard('{ArrowRight}');
      await expect(specs).toHaveAttribute('aria-selected', 'true');
      // Selection without focus would strand the user: the next arrow press would do nothing.
      await expect(specs).toHaveFocus();
      await expect(specs).toHaveAttribute('tabindex', '0');
      await expect(details).toHaveAttribute('tabindex', '-1');
      await expect(canvas.getByRole('tabpanel')).toHaveAccessibleName('Specifications');
    });

    await step('ArrowLeft wraps around to the last tab', async () => {
      details.focus();
      await userEvent.keyboard('{ArrowLeft}');
      await expect(reviews).toHaveFocus();
      await expect(reviews).toHaveAttribute('aria-selected', 'true');
    });

    await step('Home and End jump to the ends', async () => {
      await userEvent.keyboard('{Home}');
      await expect(details).toHaveFocus();
      await userEvent.keyboard('{End}');
      await expect(reviews).toHaveFocus();
    });
  },
};
