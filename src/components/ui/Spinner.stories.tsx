import type { Meta, StoryObj } from '@storybook/react-vite';
import { FullPageSpinner, Spinner } from './Spinner';

const meta = {
  title: 'UI/Spinner',
  component: Spinner,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Indeterminate busy indicators. `Spinner` is inline; `FullPageSpinner` is the route-level Suspense fallback.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **`role="status"` with an `sr-only` label.** `role="status"` is an implicit *polite* live region: when the spinner mounts, the label is announced without stealing focus. A bare spinning `<div>` is completely invisible to a screen reader — the user hears silence and concludes the app has hung.',
          '- **The spinning graphic itself is `aria-hidden`.** It carries no information a screen reader can use; the text label does all the work.',
          '- **`label=""` suppresses the announcement.** That is the correct call when an ancestor already conveys the busy state — a `<Button isLoading>` sets `aria-busy` on itself, so a second "Loading" from the spinner inside it would just be noise. Politeness includes knowing when to say nothing.',
          '- Colour comes from `text-current`, so a spinner inside a button inherits the button\'s text colour and stays legible on every variant.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    size: { control: 'radio', options: ['sm', 'md', 'lg'], description: 'Diameter and stroke width.' },
    label: {
      control: 'text',
      description: 'Announced via the `sr-only` text. Pass `""` to stay silent.',
    },
  },
  args: { size: 'md', label: 'Loading' },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => <Spinner {...args} className="text-brand-600 dark:text-brand-400" />,
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex items-center gap-6 text-brand-600 dark:text-brand-400">
      <Spinner size="sm" label="Loading small" />
      <Spinner size="md" label="Loading medium" />
      <Spinner size="lg" label="Loading large" />
    </div>
  ),
};

export const InheritsColor: Story = {
  parameters: {
    docs: {
      description: {
        story: 'The border is `border-current`, so the spinner takes the colour of its context.',
      },
    },
  },
  render: () => (
    <div className="flex items-center gap-6">
      <span className="text-brand-600"><Spinner label="" /></span>
      <span className="text-emerald-600"><Spinner label="" /></span>
      <span className="text-red-600"><Spinner label="" /></span>
      <span className="rounded-xl bg-slate-900 p-3 text-white dark:bg-slate-100 dark:text-slate-900">
        <Spinner label="" />
      </span>
    </div>
  ),
};

export const Silent: Story = {
  args: { label: '' },
  parameters: {
    docs: {
      description: {
        story:
          'With `label=""` there is no `sr-only` text and nothing is announced. Only correct when something else — an `aria-busy` button, a `role="status"` region — is already telling the user.',
      },
    },
  },
  render: (args) => <Spinner {...args} className="text-brand-600" />,
};

export const FullPage: StoryObj<typeof FullPageSpinner> = {
  parameters: {
    docs: {
      description: {
        story:
          'The route-level fallback. The visible "Loading page…" text is `aria-hidden` because the `role="status"` region inside `Spinner` already announces the same words — showing it twice on screen is fine, saying it twice out loud is not.',
      },
    },
  },
  render: () => <FullPageSpinner label="Loading products" />,
};
