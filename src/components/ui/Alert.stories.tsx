import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Alert } from './Alert';
import { Button } from './Button';

const meta = {
  title: 'UI/Alert',
  component: Alert,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'An inline message block — payment failures, stock warnings, "your order was placed".',
          '',
          '**The accessibility decision here is the choice of live-region role, and it is one of the most-misused pairs in ARIA.**',
          '',
          '| variant | role | behaviour |',
          '| --- | --- | --- |',
          '| `error`, `warning` | `role="alert"` | **assertive** — *interrupts* |',
          '| `info`, `success` | `role="status"` | **polite** — *queues* |',
          '',
          '- **`role="alert"` is an assertive live region.** It INTERRUPTS: the screen reader abandons whatever it was mid-sentence on and reads the alert immediately. That is right when the message is time-critical and the user must not keep acting on stale information — a failed payment, a validation error blocking submit. It is also genuinely *rude*, and using it for everything trains users to tune it out.',
          '- **`role="status"` is a polite live region.** It QUEUES: the message is read once the reader finishes its current utterance. Right for "Added to cart" or "Saved" — information the user wants, but is not harmed by hearing half a second later.',
          '',
          '**A caveat worth knowing:** a live region only fires on *mutation*. An Alert present in the initial DOM is simply read in document order, like any other text. The role only earns its keep when the alert appears dynamically — which is exactly when it matters.',
          '',
          'The icons are `aria-hidden` (they restate the variant, which the text already carries) and the dismiss button has an explicit `aria-label` because an icon-only button otherwise has no accessible name at all.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['info', 'success', 'warning', 'error'],
      description: 'Drives both the colour AND the ARIA role (alert vs status). See the table above.',
    },
    title: { control: 'text', description: 'Optional bold first line.' },
    children: { control: 'text', description: 'The body copy.' },
    onDismiss: {
      control: false,
      description: 'When supplied, renders a labelled dismiss button. Omit for alerts the user must not lose.',
    },
  },
  args: {
    variant: 'info',
    title: 'Free delivery',
    children: 'Orders over $100 ship free, everywhere.',
  },
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};

export const Success: Story = {
  args: {
    variant: 'success',
    title: 'Order placed',
    children: 'Order #1024 is confirmed. We have emailed your receipt.',
  },
  parameters: {
    docs: { description: { story: 'Polite — `role="status"`. It waits its turn.' } },
  },
};

export const Warning: Story = {
  args: {
    variant: 'warning',
    title: 'Only 2 left in stock',
    children: 'Order soon — this item is selling fast.',
  },
  parameters: {
    docs: { description: { story: 'Assertive — `role="alert"`. It interrupts.' } },
  },
};

export const ErrorAlert: Story = {
  name: 'Error',
  args: {
    variant: 'error',
    title: 'Payment declined',
    children: 'Your bank rejected the transaction. Try another card, or contact your bank.',
  },
  parameters: {
    docs: {
      description: {
        story:
          'Assertive — `role="alert"`. The user must not continue believing the order went through, so interrupting is the correct, proportionate choice.',
      },
    },
  },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Alert variant="info" title="Free delivery">Orders over $100 ship free.</Alert>
      <Alert variant="success" title="Order placed">Order #1024 is confirmed.</Alert>
      <Alert variant="warning" title="Only 2 left in stock">Order soon.</Alert>
      <Alert variant="error" title="Payment declined">Your bank rejected the transaction.</Alert>
    </div>
  ),
};

export const WithoutTitle: Story = {
  args: { title: undefined, children: 'Prices include GST.' },
};

/** Named, so it is a real component and its hooks are safe. */
function DismissibleAlertDemo() {
  const [visible, setVisible] = useState(true);

  return (
    <div className="flex flex-col items-start gap-3">
      {visible ? (
        <Alert variant="success" title="Added to cart" onDismiss={() => setVisible(false)}>
          Sony WH-1000XM5 · Qty 1
        </Alert>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">Dismissed.</p>
      )}
      <Button variant="outline" size="sm" onClick={() => setVisible(true)} disabled={visible}>
        Show again
      </Button>
    </div>
  );
}

export const Dismissible: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Stateful wrapper. The dismiss button is icon-only, so it carries `aria-label="Dismiss"` — without it a screen reader announces "button" and nothing more. Re-mounting the alert shows it announced again: a live region only fires on mutation.',
      },
    },
  },
  render: () => <DismissibleAlertDemo />,
};
