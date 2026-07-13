import type { Meta, StoryObj } from '@storybook/react-vite';
import { Inbox, Package, Search, ShoppingCart } from 'lucide-react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';

const meta = {
  title: 'UI/EmptyState',
  component: EmptyState,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The "there is nothing here" surface — an empty cart, a search with no results, an order list before the first order.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **The icon is `aria-hidden`.** It restates the title in pictures. Announcing it would just duplicate the heading; the words do the work.',
          '- **The title is a real text node, not alt text on an illustration.** A screen-reader user gets the same sentence a sighted user does.',
          '',
          '**The product decision that matters more than either:** an empty state without a way out is a dead end. The `action` slot exists to make the exit mandatory-by-design — "Your cart is empty" is a statement, "Your cart is empty → Browse products" is a screen. Every story below has an action for that reason.',
          '',
          'Note that an empty state which appears *after* a search should live next to a `role="status"` region announcing "No results" — the empty state itself is static content, and static content is not announced when it swaps in. That belongs to the search feature, not to this component.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    icon: { control: false, description: 'Decorative — rendered `aria-hidden`.' },
    title: { control: 'text', description: 'The headline. Say what is empty, plainly.' },
    description: { control: 'text', description: 'One sentence of context or reassurance.' },
    action: { control: false, description: 'Usually a `<Button>`. Give the user a way out.' },
  },
  args: {
    icon: <ShoppingCart />,
    title: 'Your cart is empty',
    description: 'Browse our catalogue and add something you like.',
    action: <Button>Browse products</Button>,
  },
  decorators: [(Story) => <div className="max-w-lg"><Story /></div>],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EmptyCart: Story = {};

export const NoSearchResults: Story = {
  args: {
    icon: <Search />,
    title: 'No products match "xylophone"',
    description: 'Try a different search term, or clear your filters to see everything.',
    action: <Button variant="outline">Clear filters</Button>,
  },
};

export const NoOrders: Story = {
  args: {
    icon: <Package />,
    title: 'No orders yet',
    description: 'When you place your first order it will show up here, with live tracking.',
    action: <Button>Start shopping</Button>,
  },
};

export const WithoutAction: Story = {
  args: {
    icon: <Inbox />,
    title: 'No notifications',
    description: 'You are all caught up.',
    action: undefined,
  },
  parameters: {
    docs: {
      description: {
        story:
          'The one legitimate case for omitting the action: nothing is wrong and there is nothing for the user to *do*. If the user is stuck, they need a button.',
      },
    },
  },
};

export const TitleOnly: Story = {
  args: { icon: undefined, description: undefined, title: 'Nothing here yet', action: undefined },
};
