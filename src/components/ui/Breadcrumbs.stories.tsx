import type { Meta, StoryObj } from '@storybook/react-vite';
import { Breadcrumbs } from './Breadcrumbs';

const meta = {
  title: 'UI/Breadcrumbs',
  component: Breadcrumbs,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The trail above a product page: Home → Electronics → Audio → Sony WH-1000XM5.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **`<nav aria-label="Breadcrumb">`.** The label is not decoration. A page routinely has several `navigation` landmarks — the primary nav, the footer nav, this — and a screen reader shows them all in its landmark list. Unlabelled, they are three identical entries called "navigation", and the user has to enter each one to find out which is which.',
          '- **`aria-current="page"` on the last item.** Bolder text says "you are here" to sighted users only; `aria-current` says it to everyone.',
          '- **The last item is not a link.** You do not link to where the user already is — a link that navigates nowhere is a broken promise, and screen-reader users routinely pull up a page\'s link list where it would appear as a genuine destination.',
          '- **The chevrons are `aria-hidden`.** The `<ol>` structure already communicates the hierarchy; announcing them gives you "Home, greater than, Electronics, greater than, Audio", which is noise.',
          '- An ordered list, because the order **is** the meaning.',
          '',
          "Uses react-router's `<Link>`, so these are client-side navigations. The routing context comes from the global `MemoryRouter` decorator in `.storybook/preview.tsx`.",
        ].join('\n'),
      },
    },
  },
  argTypes: {
    items: {
      control: 'object',
      description: 'Array of `{ label, to? }`. Omit `to` on the last item — it is the current page.',
    },
  },
  args: {
    items: [
      { label: 'Home', to: '/' },
      { label: 'Electronics', to: '/c/electronics' },
      { label: 'Audio', to: '/c/electronics/audio' },
      { label: 'Sony WH-1000XM5' },
    ],
  },
  // No MemoryRouter decorator here: `.storybook/preview.tsx` already wraps EVERY story in
  // one (along with the Redux store, the QueryClient and the toast provider). Adding a
  // second one throws "You cannot render a <Router> inside another <Router>" — React Router
  // keeps its navigation context in a single provider by design, and nesting two means two
  // competing histories.
} satisfies Meta<typeof Breadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TwoLevels: Story = {
  args: {
    items: [
      { label: 'Home', to: '/' },
      { label: 'Cart' },
    ],
  },
};

export const Deep: Story = {
  args: {
    items: [
      { label: 'Home', to: '/' },
      { label: 'Electronics', to: '/c/electronics' },
      { label: 'Audio', to: '/c/electronics/audio' },
      { label: 'Headphones', to: '/c/electronics/audio/headphones' },
      { label: 'Over-ear', to: '/c/electronics/audio/headphones/over-ear' },
      { label: 'Sony WH-1000XM5' },
    ],
  },
  parameters: {
    docs: { description: { story: 'Wraps rather than overflowing on narrow viewports.' } },
  },
};

export const SingleItem: Story = {
  args: { items: [{ label: 'Home' }] },
  parameters: {
    docs: {
      description: {
        story: 'One item — no separator is rendered, and it still gets `aria-current="page"`.',
      },
    },
  },
};
