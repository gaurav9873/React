import type { Meta, StoryObj } from '@storybook/react-vite';
import { Price } from './Price';

const meta = {
  title: 'UI/Price',
  component: Price,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Formats a price, with an optional strikethrough "was" price and a discount badge. Uses `formatCurrency` / `formatDiscount` from `@/lib/format`, which cache their `Intl` formatters at module level — constructing one per card on a 60-card grid is a real, measurable cost.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **The old price uses a semantic `<s>`, not a `line-through` class on a `<span>`.** The strikethrough is *meaning* here — "this price is no longer accurate" — and some screen readers announce the `<s>` boundary. A CSS-only strikethrough is invisible to every one of them, so the user hears two prices back to back with no idea which one they actually pay. That is not a cosmetic bug; it is a pricing bug.',
          '- An `sr-only` **"Was"** prefix removes the last of that ambiguity for readers that do not announce `<s>`.',
          '- `tabular-nums` keeps prices aligned in a column — a typographic detail, but it stops the grid from looking broken.',
          '',
          '**Defensive detail:** `formatDiscount` already guards `compareAt > value`, so a stale or equal `compareAt` from the API degrades quietly to "no discount" instead of rendering a nonsensical `-0% off` badge.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    value: { control: 'number', description: 'What the customer actually pays.' },
    compareAt: {
      control: 'number',
      description: 'The "was" price. Ignored unless genuinely higher than `value`.',
    },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
  },
  args: { value: 26990, compareAt: 34990, size: 'md' },
} satisfies Meta<typeof Price>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Discounted: Story = {};

export const FullPrice: Story = {
  args: { compareAt: null },
  parameters: {
    docs: { description: { story: 'No `compareAt` — no strikethrough, no badge.' } },
  },
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Price value={26990} compareAt={34990} size="sm" />
      <Price value={26990} compareAt={34990} size="md" />
      <Price value={26990} compareAt={34990} size="lg" />
    </div>
  ),
};

export const StaleCompareAt: Story = {
  args: { value: 26990, compareAt: 26990 },
  parameters: {
    docs: {
      description: {
        story:
          '`compareAt` equals `value` — a stale price from the API. It degrades to a plain price rather than rendering "-0% off". The equivalent guard catches a `compareAt` *lower* than the price too.',
      },
    },
  },
};

export const DeepDiscount: Story = {
  args: { value: 999, compareAt: 4999, size: 'lg' },
};

export const InAGrid: Story = {
  parameters: {
    docs: {
      description: {
        story: '`tabular-nums` keeps the digits aligned down the column.',
      },
    },
  },
  render: () => (
    <ul className="flex max-w-xs flex-col gap-3">
      {[
        { name: 'Sony WH-1000XM5', value: 26990, compareAt: 34990 },
        { name: 'Bose QC45', value: 24900, compareAt: null },
        { name: 'AirPods Pro', value: 19900, compareAt: 24900 },
        { name: 'Marshall Major V', value: 9999, compareAt: null },
      ].map((product) => (
        <li key={product.name} className="flex items-baseline justify-between gap-4">
          <span className="text-sm text-slate-600 dark:text-slate-400">{product.name}</span>
          <Price value={product.value} compareAt={product.compareAt} size="sm" />
        </li>
      ))}
    </ul>
  ),
};
