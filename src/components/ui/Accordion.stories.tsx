import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Accordion } from './Accordion';

const meta = {
  title: 'UI/Accordion',
  component: Accordion,
  subcomponents: { 'Accordion.Item': Accordion.Item },
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The WAI-ARIA **disclosure** pattern, composed. Used for the product FAQ and the specification sections.',
          '',
          '### An accordion is not tabs',
          '',
          'Worth being precise, because the two get confused constantly:',
          '',
          '| | Tabs | Accordion (disclosure) |',
          '| --- | --- | --- |',
          '| relationship | mutually exclusive views of **one** region | independent show/hide toggles |',
          '| roles | `tablist` / `tab` / `tabpanel` | plain `<button>` — **no invented roles** |',
          '| keyboard | roving tabindex, arrow keys | each header is a normal tab stop |',
          '| open at once | exactly one | one, or many with `allowMultiple` |',
          '',
          'Putting `role="tab"` on an accordion header would promise a keyboard model we do not implement — the user presses → and nothing happens. So this component uses a plain `<button aria-expanded>` and invents nothing.',
          '',
          '### Accessibility decisions',
          '',
          '- **`aria-expanded` is the whole disclosure pattern in one attribute.** It is what makes a screen reader announce "collapsed" / "expanded". Without it the user presses a button, content appears somewhere below them, and they are told *nothing at all*.',
          '- **`aria-controls`** names the region the button reveals, so the relationship survives the fact that the panel is a DOM sibling rather than a child.',
          '- **Each trigger is wrapped in an `<h3>`.** This is not decoration: screen-reader users navigate long pages by jumping heading to heading (the `h` key in NVDA/JAWS). If the sections are not headings, an FAQ page becomes one undifferentiated blob with no outline. The `<button>` lives *inside* the heading — that keeps both semantics; putting `role="heading"` on the button itself would make it a heading **or** a button, not both.',
          '- **The panel is `role="region"` + `aria-labelledby`,** so it is a named landmark the user can jump straight to.',
          '- **Closed panels are unmounted, not CSS-hidden.** `display: none` would also be a11y-correct (hidden content is properly removed from the a11y tree and the tab order), but unmounting means a closed panel\'s effects, subscriptions and network requests are not running. The trade-off is losing internal state on collapse — which is why `hidden` is the better choice for a panel holding a half-filled form, and unmounting is right for the static FAQ content here.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    defaultOpen: { control: 'object', description: 'Item values open on first render.' },
    allowMultiple: {
      control: 'boolean',
      description: 'When false (default), opening one item closes the others.',
    },
  },
  args: { defaultOpen: ['shipping'], allowMultiple: false, children: null },
  decorators: [(Story) => <div className="max-w-xl"><Story /></div>],
} satisfies Meta<typeof Accordion>;

export default meta;
type Story = StoryObj<typeof meta>;

const FAQ = [
  {
    value: 'shipping',
    title: 'When will my order arrive?',
    body: 'Standard delivery is 3–5 working days. Orders placed before 2pm ship the same day, and you will get a tracking link by email as soon as the parcel leaves our warehouse.',
  },
  {
    value: 'returns',
    title: 'What is your returns policy?',
    body: 'Return anything unopened within 30 days for a full refund. Opened electronics can be returned within 14 days if faulty. Return shipping is free.',
  },
  {
    value: 'warranty',
    title: 'Is there a warranty?',
    body: 'All electronics carry a 2-year manufacturer warranty. Register your product within 30 days to extend it to 3 years at no cost.',
  },
];

export const Default: Story = {
  render: () => (
    <Accordion defaultOpen={['shipping']}>
      {FAQ.map((item) => (
        <Accordion.Item key={item.value} value={item.value} title={item.title}>
          {item.body}
        </Accordion.Item>
      ))}
    </Accordion>
  ),
};

export const AllowMultiple: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'With `allowMultiple`, several sections can be open at once — right for a specification list a user wants to compare across, wrong for a wizard where one step at a time is the point.',
      },
    },
  },
  render: () => (
    <Accordion allowMultiple defaultOpen={['shipping', 'returns']}>
      {FAQ.map((item) => (
        <Accordion.Item key={item.value} value={item.value} title={item.title}>
          {item.body}
        </Accordion.Item>
      ))}
    </Accordion>
  ),
};

export const AllClosed: Story = {
  render: () => (
    <Accordion>
      {FAQ.map((item) => (
        <Accordion.Item key={item.value} value={item.value} title={item.title}>
          {item.body}
        </Accordion.Item>
      ))}
    </Accordion>
  ),
};

export const WithDisabledItem: Story = {
  render: () => (
    <Accordion defaultOpen={['shipping']}>
      <Accordion.Item value="shipping" title="When will my order arrive?">
        {FAQ[0]!.body}
      </Accordion.Item>
      <Accordion.Item value="gifting" title="Gift wrapping (unavailable in your region)" disabled>
        Not available here.
      </Accordion.Item>
    </Accordion>
  ),
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Proves the disclosure contract: `aria-expanded` flips, the panel is revealed and named by its trigger, and in single-open mode opening one section collapses the other.',
      },
    },
  },
  render: () => (
    <Accordion defaultOpen={['shipping']}>
      {FAQ.map((item) => (
        <Accordion.Item key={item.value} value={item.value} title={item.title}>
          {item.body}
        </Accordion.Item>
      ))}
    </Accordion>
  ),
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const shipping = canvas.getByRole('button', { name: /when will my order arrive/i });
    const returns = canvas.getByRole('button', { name: /returns policy/i });

    await step('Initial state is reflected in aria-expanded', async () => {
      await expect(shipping).toHaveAttribute('aria-expanded', 'true');
      await expect(returns).toHaveAttribute('aria-expanded', 'false');
      // The open panel is a named region, reachable directly from a screen reader's
      // landmark list — that is what aria-labelledby buys.
      await expect(
        canvas.getByRole('region', { name: /when will my order arrive/i }),
      ).toBeInTheDocument();
    });

    await step('Enter on a collapsed header opens it', async () => {
      returns.focus();
      await expect(returns).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      await expect(returns).toHaveAttribute('aria-expanded', 'true');
      await expect(canvas.getByRole('region', { name: /returns policy/i })).toBeInTheDocument();
    });

    await step('Single-open mode collapsed the previously-open section', async () => {
      await expect(shipping).toHaveAttribute('aria-expanded', 'false');
      await expect(
        canvas.queryByRole('region', { name: /when will my order arrive/i }),
      ).not.toBeInTheDocument();
    });

    await step('Space toggles it closed again', async () => {
      await userEvent.keyboard(' ');
      await expect(returns).toHaveAttribute('aria-expanded', 'false');
    });
  },
};
