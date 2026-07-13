import type { Meta, StoryObj } from '@storybook/react-vite';
import { Select } from './Select';

const CATEGORIES = [
  { value: 'audio', label: 'Audio' },
  { value: 'wearables', label: 'Wearables' },
  { value: 'laptops', label: 'Laptops' },
  { value: 'phones', label: 'Phones' },
  { value: 'discontinued', label: 'Discontinued', disabled: true },
];

const meta = {
  title: 'UI/Select',
  component: Select,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A styled **native** `<select>`. Used for sort order, category filters and address country.',
          '',
          '**Why native, not a custom listbox:** a correct custom listbox is a week of work — typeahead, virtual focus management, `aria-activedescendant`, touch behaviour — to land somewhere *worse* than the platform gives free. On mobile the native picker is genuinely better UX. Reach for a custom one only when you need option content the platform cannot render (avatars, two-line options).',
          '',
          '**Accessibility decisions:**',
          '',
          '- `appearance-none` strips the native arrow, so we draw our own. It is `aria-hidden` and `pointer-events-none` so clicks fall through to the select underneath — a decorative chevron that eats clicks is a classic self-inflicted bug.',
          '- The placeholder is a `disabled` option with an **empty value**. It is visible as the prompt but `required` validation rejects it, so "Select a category" can never be submitted as data.',
          '- Same `useId` / `aria-describedby` / `aria-invalid` / `role="alert"` contract as `Input` — see that component for the full reasoning.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    label: { control: 'text', description: 'Required. Bound via `<label htmlFor>`.' },
    options: { control: 'object', description: 'Array of `{ value, label, disabled? }`.' },
    placeholder: {
      control: 'text',
      description: 'Rendered as a disabled, empty-valued first option so it cannot be submitted.',
    },
    error: { control: 'text', description: 'Sets `aria-invalid` and renders a `role="alert"`.' },
    hint: { control: 'text', description: 'Helper text, wired into `aria-describedby`.' },
    required: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  args: {
    label: 'Category',
    options: CATEGORIES,
    placeholder: 'Select a category',
  },
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { hint: 'Narrows the product grid below.' },
};

export const WithError: Story = {
  args: { error: 'Please choose a category.', required: true },
};

export const Preselected: Story = {
  args: { defaultValue: 'laptops', placeholder: undefined },
};

export const WithDisabledOption: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '"Discontinued" is present but unselectable. Keeping it visible (rather than filtering it out) tells the user the option exists but is unavailable — silently removing it just looks like a missing feature.',
      },
    },
  },
};

export const Disabled: Story = {
  args: { disabled: true, defaultValue: 'audio', placeholder: undefined },
};

export const NoPlaceholder: Story = {
  args: { placeholder: undefined, label: 'Sort by', options: [
    { value: 'relevance', label: 'Relevance' },
    { value: 'price-asc', label: 'Price: low to high' },
    { value: 'price-desc', label: 'Price: high to low' },
  ] },
};
