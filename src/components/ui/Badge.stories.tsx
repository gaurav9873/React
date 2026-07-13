import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A small status pill — order status, stock level, discount percentage.',
          '',
          '**Accessibility decision: a badge is *text*, not an announcement.** It renders a plain `<span>` with no ARIA role, and that is deliberate. "Shipped" sitting next to an order number reads perfectly well as prose; giving it `role="status"` would turn it into a live region that announces itself on every re-render.',
          '',
          '**The failure mode to watch for is WCAG 1.4.1 (Use of Color).** If a badge\'s colour is the only thing carrying its meaning — a bare red dot for "error", a green one for "in stock" — that is a failure, and it is invisible to roughly 1 in 12 men. The fix is words inside the badge, not an ARIA role bolted on top. Every variant below has a text label for exactly that reason.',
          '',
          'Contrast is checked in both themes: the `ring-1 ring-inset` keeps the pill legible against tinted card backgrounds where a fill alone would wash out.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['neutral', 'success', 'warning', 'danger', 'brand'],
      description: 'Semantic colour. Always pair it with words — colour alone fails WCAG 1.4.1.',
    },
    size: { control: 'radio', options: ['sm', 'md'], description: 'Compact or default.' },
    children: { control: 'text', description: 'The label. Never leave a badge empty.' },
  },
  args: { children: 'In stock', variant: 'success', size: 'md' },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="neutral">Draft</Badge>
      <Badge variant="success">In stock</Badge>
      <Badge variant="warning">Low stock</Badge>
      <Badge variant="danger">Out of stock</Badge>
      <Badge variant="brand">Bestseller</Badge>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge size="sm" variant="brand">sm</Badge>
      <Badge size="md" variant="brand">md</Badge>
    </div>
  ),
};

export const InContext: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Order-status pills as they appear in the order list. Each carries its meaning in text.',
      },
    },
  },
  render: () => (
    <ul className="flex max-w-sm flex-col gap-2">
      {[
        { id: '1024', status: 'Delivered', variant: 'success' as const },
        { id: '1023', status: 'In transit', variant: 'brand' as const },
        { id: '1022', status: 'Delayed', variant: 'warning' as const },
        { id: '1021', status: 'Cancelled', variant: 'danger' as const },
      ].map((order) => (
        <li
          key={order.id}
          className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-slate-800"
        >
          <span className="font-medium text-slate-900 dark:text-slate-100">Order #{order.id}</span>
          <Badge variant={order.variant}>{order.status}</Badge>
        </li>
      ))}
    </ul>
  ),
};
