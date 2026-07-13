import type { Meta, StoryObj } from '@storybook/react-vite';
import { Textarea } from './Textarea';

const meta = {
  title: 'UI/Textarea',
  component: Textarea,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Multi-line text entry — used for review bodies and delivery notes.',
          '',
          '**Accessibility decisions** — identical contract to `Input`, deliberately:',
          '',
          '- `useId()` generates the id, so `<label htmlFor>` binds correctly and never collides across two instances on a page.',
          '- `aria-describedby` points at the hint and/or the error. This is the *only* mechanism that attaches the error text to the field for a screen-reader user — visual proximity communicates nothing to them.',
          '- The error paragraph carries `role="alert"` so it interrupts and is announced when validation fails after submit, while focus is elsewhere.',
          '- `aria-invalid` marks the field invalid in the a11y tree; the red border is not enough on its own (WCAG 1.4.1).',
          '- Resizing is left as `resize-y`. Disabling resize entirely traps users with low vision who need more visible lines.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    label: { control: 'text', description: 'Required. Rendered in a real `<label htmlFor>`.' },
    error: { control: 'text', description: 'Sets `aria-invalid` and renders a `role="alert"`.' },
    hint: { control: 'text', description: 'Helper text, wired into `aria-describedby`.' },
    rows: { control: { type: 'number', min: 2, max: 12 }, description: 'Initial visible lines.' },
    required: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: {
    label: 'Your review',
    placeholder: 'What did you think of the product?',
    rows: 4,
  },
  decorators: [(Story) => <div className="max-w-md"><Story /></div>],
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { hint: 'Minimum 20 characters. Be specific — it helps other shoppers.' },
};

export const WithError: Story = {
  args: {
    error: 'Your review must be at least 20 characters.',
    defaultValue: 'Good',
  },
};

export const Required: Story = {
  args: { label: 'Reason for return', required: true, hint: 'We use this to improve our listings.' },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'This review has been submitted and can no longer be edited.' },
};

export const Tall: Story = {
  args: { rows: 10, label: 'Delivery instructions' },
};
