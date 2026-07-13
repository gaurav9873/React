import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from './Checkbox';

const meta = {
  title: 'UI/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A styled **native** `<input type="checkbox">` — used for filter facets, marketing consent and "same as billing address".',
          '',
          '**Accessibility decisions:**',
          '',
          '- **A real input, not a `<div role="checkbox">`.** The native element gives Space-to-toggle, form participation, the indeterminate state and the correct announcement for free. The styling trick is `appearance-none` plus a background-image checkmark, which keeps the element — and therefore all of its keyboard behaviour — intact.',
          '- **The label wraps in `<label htmlFor>`**, which makes the *text* a click target too. A 16px checkbox on its own is far under the 24×24 CSS-px minimum of WCAG 2.5.8 (Target Size).',
          '- **`description` is wired via `aria-describedby`**, so "We\'ll only email you about this order" is read as part of the control rather than orphaned next to it.',
          '- `aria-invalid` + a `role="alert"` error, same contract as `Input`.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    label: { control: 'text', description: 'The accessible name. Clicking it toggles the box.' },
    description: {
      control: 'text',
      description: 'Secondary text, attached via `aria-describedby`.',
    },
    error: { control: 'text', description: 'Sets `aria-invalid` and renders a `role="alert"`.' },
    checked: { control: false, description: 'Controlled state — pair with `onChange`.' },
    defaultChecked: { control: 'boolean', description: 'Uncontrolled initial state.' },
    disabled: { control: 'boolean' },
  },
  args: {
    label: 'Email me about my order',
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Checked: Story = {
  args: { defaultChecked: true },
};

export const WithDescription: Story = {
  args: {
    label: 'Subscribe to the newsletter',
    description: "One email a week. Unsubscribe any time — we won't sell your address.",
  },
};

export const WithError: Story = {
  args: {
    label: 'I accept the terms and conditions',
    error: 'You must accept the terms to place an order.',
  },
};

export const Disabled: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Checkbox label="Free shipping (unavailable in your region)" disabled />
      <Checkbox label="Gift wrapping" description="Adds $9.99." disabled defaultChecked />
    </div>
  ),
};

export const FilterGroup: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'How the checkbox is used in the product filter sidebar. Note each instance generates its own `useId`, so the ids never collide — which is exactly what would break if we had numbered them by index.',
      },
    },
  },
  render: () => (
    <fieldset className="flex flex-col gap-3">
      {/* A <fieldset> + <legend> groups related checkboxes so a screen reader announces the
          group name before each option: "Brand, Sony, checkbox, not checked". */}
      <legend className="mb-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
        Brand
      </legend>
      <Checkbox label="Sony" description="128 products" defaultChecked />
      <Checkbox label="Bose" description="64 products" />
      <Checkbox label="Sennheiser" description="41 products" />
      <Checkbox label="Marshall" description="0 products" disabled />
    </fieldset>
  ),
};
