import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Price } from './Price';

const meta = {
  title: 'UI/Card',
  component: Card,
  subcomponents: { 'Card.Header': Card.Header, 'Card.Body': Card.Body, 'Card.Footer': Card.Footer },
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A surface — the shell around orders, addresses, product summaries. Built as a **compound component**.',
          '',
          '**What the compound pattern buys:**',
          '',
          'The alternative is a *configuration* API: `<Card title footer headerAction titleClassName footerAlign hasDivider …>` — fifteen props whose only job is to describe a layout the caller could simply have **written**. Every new consumer need adds a sixteenth prop, and the prop list slowly becomes a bad, private re-implementation of JSX.',
          '',
          'Compound components invert that. `Card` owns the shell — the border, radius, background, dark-mode treatment, the parts that must stay consistent across the app — and hands the caller slots for everything else. Composition is then unbounded and free.',
          '',
          '**How the sub-components are attached:** they are ordinary components assigned as static properties on the parent (`Object.assign(CardRoot, { Header, Body, Footer })`). That is purely ergonomic — it signals the relationship, gives you one import, and makes `<Card.Header>` read as "a header *of a card*". They are also exported individually for consumers who prefer named imports and for React DevTools, which shows real component names rather than "Anonymous".',
          '',
          '**Note what this Card does *not* do: it has no context.** The parts share no state, only visual language, so context would be ceremony with no payoff. `Tabs` is the case where genuinely shared state (which tab is active, the id prefix wiring `aria-controls`) makes context earn its keep.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    children: { control: false, description: 'Compose `Card.Header` / `Card.Body` / `Card.Footer`.' },
    className: { control: 'text', description: 'Merged with `cn()`, so it reliably overrides.' },
  },
  args: {},
  decorators: [(Story) => <div className="max-w-md"><Story /></div>],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Card>
      <Card.Header>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Order #1024</h3>
        <Badge variant="success">Shipped</Badge>
      </Card.Header>
      <Card.Body>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sony WH-1000XM5 · Qty 1 · Arriving Tuesday
        </p>
      </Card.Body>
      <Card.Footer>
        <Button variant="ghost" size="sm">View invoice</Button>
        <Button size="sm">Track parcel</Button>
      </Card.Footer>
    </Card>
  ),
};

export const BodyOnly: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Every slot is optional. That is the whole benefit — no `hasHeader` prop needed.',
      },
    },
  },
  render: () => (
    <Card>
      <Card.Body>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Free delivery on orders over $100.
        </p>
      </Card.Body>
    </Card>
  ),
};

export const HeaderAndBody: Story = {
  render: () => (
    <Card>
      <Card.Header>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Delivery address
        </h3>
        <Button variant="ghost" size="sm">Edit</Button>
      </Card.Header>
      <Card.Body>
        <address className="text-sm leading-relaxed text-slate-600 not-italic dark:text-slate-400">
          Ada Lovelace
          <br />
          12 Analytical Engine Lane
          <br />
          Bengaluru 560001
        </address>
      </Card.Body>
    </Card>
  ),
};

export const ProductSummary: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Arbitrary composition — a Price and a Rating land inside the body with no new Card props invented to accommodate them.',
      },
    },
  },
  render: () => (
    <Card>
      <Card.Body className="flex flex-col gap-2">
        <div className="aspect-video rounded-lg bg-slate-100 dark:bg-slate-800" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Sony WH-1000XM5
        </h3>
        <Price value={26990} compareAt={34990} />
      </Card.Body>
      <Card.Footer>
        <Button size="sm" fullWidth>Add to cart</Button>
      </Card.Footer>
    </Card>
  ),
};

export const OverriddenStyling: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`className` passes through `cn()` (clsx + tailwind-merge), so `border-brand-500` actually beats the default `border-slate-200` rather than losing to it on source order.',
      },
    },
  },
  render: () => (
    <Card className="border-brand-500 ring-2 ring-brand-500/20 dark:border-brand-500">
      <Card.Body>
        <p className="text-sm text-slate-600 dark:text-slate-400">Selected payment method.</p>
      </Card.Body>
    </Card>
  ),
};
