import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { QuantityStepper } from './QuantityStepper';

const meta = {
  title: 'UI/QuantityStepper',
  component: QuantityStepper,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The − [n] + control on cart lines and the product page.',
          '',
          '### Accessibility decisions',
          '',
          '- **Both buttons carry an `aria-label`.** Their only content is a decorative SVG, so without one they announce as "button" and the user has no idea what they do. The label states the button\'s *purpose* — "Decrease quantity" — which is exactly what an accessible name is for.',
          '- **The labels are disambiguated by `itemLabel`.** A cart with four lines has four "Increase quantity" buttons; a screen-reader user pulling up the buttons list sees four identical entries. `itemLabel="Sony WH-1000XM5"` makes it "Increase quantity for Sony WH-1000XM5".',
          '- **The value is `aria-live="polite"`.** Press "+" and the reader announces the button name — but says nothing about whether the number actually moved. The live region is what confirms it: "Quantity: 3".',
          '- **Buttons are `disabled` at the bounds**, so a keyboard user is not left pressing a control that silently does nothing.',
          '',
          '### Why the value is text, not an `<input type="number">`',
          '',
          'The value only ever changes through the two buttons. A number input would drag in a second set of native spinners, free-text entry to validate, an empty-string state, and locale-specific parsing — all to display a number the user cannot type into anyway.',
          '',
          '**One correctness detail:** the component clamps internally rather than trusting the caller. A double-click on "+" at the boundary can otherwise push the value past `max` before the disabled state has re-rendered.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    value: { control: { type: 'number' }, description: 'Controlled.' },
    min: { control: { type: 'number' }, description: 'Decrement is disabled at this value.' },
    max: { control: { type: 'number' }, description: 'Increment is disabled at this value.' },
    disabled: { control: 'boolean' },
    itemLabel: {
      control: 'text',
      description: 'Disambiguates the aria-labels when several steppers share a page.',
    },
    onChange: { control: false },
  },
  args: { value: 1, min: 1, max: 10, disabled: false, onChange: () => {} },
} satisfies Meta<typeof QuantityStepper>;

export default meta;
type Story = StoryObj<typeof meta>;

function StepperDemo({
  initial = 1,
  min = 1,
  max = 10,
  disabled = false,
  itemLabel,
}: {
  initial?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  itemLabel?: string;
}) {
  const [value, setValue] = useState(initial);

  return (
    <QuantityStepper
      value={value}
      onChange={setValue}
      min={min}
      max={max}
      disabled={disabled}
      itemLabel={itemLabel}
    />
  );
}

export const Default: Story = {
  render: () => <StepperDemo />,
};

export const AtMinimum: Story = {
  parameters: {
    docs: { description: { story: 'The − button is disabled — you cannot go below `min`.' } },
  },
  render: () => <StepperDemo initial={1} min={1} />,
};

export const AtMaximum: Story = {
  parameters: {
    docs: {
      description: {
        story: 'The + button is disabled. This is the "only 5 left in stock" case.',
      },
    },
  },
  render: () => <StepperDemo initial={5} max={5} />,
};

export const Disabled: Story = {
  render: () => <StepperDemo initial={3} disabled />,
};

export const InACartLine: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Two steppers on one page. Inspect the buttons: `aria-label="Increase quantity for Sony WH-1000XM5"` vs `…for Bose QC45`. Without `itemLabel` a screen-reader user pulling up the buttons list would see two identical, indistinguishable entries.',
      },
    },
  },
  render: () => (
    <ul className="flex max-w-sm flex-col gap-4">
      {[
        { name: 'Sony WH-1000XM5', qty: 1 },
        { name: 'Bose QC45', qty: 2 },
      ].map((line) => (
        <li key={line.name} className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {line.name}
          </span>
          <StepperDemo initial={line.qty} itemLabel={line.name} max={5} />
        </li>
      ))}
    </ul>
  ),
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Verifies the accessible names, that the value updates from the keyboard, and that the − button disables itself exactly at `min`.',
      },
    },
  },
  render: () => <StepperDemo initial={1} min={1} max={3} />,
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const decrease = canvas.getByRole('button', { name: 'Decrease quantity' });
    const increase = canvas.getByRole('button', { name: 'Increase quantity' });

    await step('At min, only increment is available', async () => {
      await expect(decrease).toBeDisabled();
      await expect(increase).toBeEnabled();
    });

    await step('Enter on + increments, and − becomes available', async () => {
      increase.focus();
      await userEvent.keyboard('{Enter}');
      await expect(canvas.getByText('2')).toBeInTheDocument();
      await expect(decrease).toBeEnabled();
    });

    await step('Incrementing to max disables +', async () => {
      await userEvent.keyboard('{Enter}');
      await expect(canvas.getByText('3')).toBeInTheDocument();
      await expect(increase).toBeDisabled();
    });

    await step('Decrementing back to min disables − again', async () => {
      await userEvent.click(decrease);
      await userEvent.click(decrease);
      await expect(canvas.getByText('1')).toBeInTheDocument();
      await expect(decrease).toBeDisabled();
    });
  },
};
