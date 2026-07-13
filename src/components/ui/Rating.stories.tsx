import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Rating } from './Rating';

const meta = {
  title: 'UI/Rating',
  component: Rating,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Star rating — read-only on product cards, interactive in the review form. **The two modes are genuinely different widgets**, and that is the interesting part.',
          '',
          '### Read-only: ONE `role="img"`, not five icons',
          '',
          'Five separate star nodes is the default thing to write, and it is genuinely bad:',
          '',
          '- **Best case**, each star is `aria-hidden` and the rating is simply *absent* from the accessibility tree — so a screen-reader user shopping for headphones cannot tell a 5-star product from a 1-star one. The single most useful signal on the card is invisible to them.',
          '- **Worst case**, each star carries a label and the user hears *"star, star, star, star, star"* — five nodes of noise that still never say "4.5".',
          '',
          'So the whole cluster becomes one node: `role="img"` tells assistive tech *"this is a single graphic, do not walk into it"*, and `aria-label` supplies its alt text. The user hears exactly one sentence — **"Rated 4.5 out of 5, 128 reviews"** — which is the entire information content of the widget, delivered the way an image delivers it. Because that is what it is.',
          '',
          'The review count is `aria-hidden` for the same reason: it is already inside the label, and exposing it would make the reader say "128" twice.',
          '',
          '### Interactive: a real radio group',
          '',
          '"Pick exactly one of five mutually-exclusive options" is the textbook definition of a radio group. Using the native one means <kbd>←</kbd>/<kbd>→</kbd> move between stars, <kbd>Space</kbd> selects, the group is **one tab stop**, and the current value is announced — all from the platform, none of it written by us. Five `<button>`s would give five tab stops and no notion of a selected value at all.',
          '',
          'The inputs are `sr-only`, **not** `display: none` — a hidden input is not focusable, which would silently destroy the exact keyboard behaviour we came here for. They stay in the a11y tree; the stars are just their skin, and `has-[:focus-visible]` moves the focus ring onto the visible star.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    value: {
      control: { type: 'range', min: 0, max: 5, step: 0.5 },
      description: 'Fractional values render a genuine half star (read-only mode).',
    },
    count: { control: 'number', description: 'Review count. Folded into the `aria-label`.' },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
    interactive: {
      control: 'boolean',
      description: 'Switches from `role="img"` to a `role="radiogroup"`. Pair with `onChange`.',
    },
    onChange: { control: false },
  },
  args: { value: 4.5, count: 128, size: 'md', interactive: false },
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Inspect the DOM: a single `role="img"` with `aria-label="Rated 4.5 out of 5, 128 reviews"`. Five stars on screen, one node in the a11y tree.',
      },
    },
  },
};

export const HalfStars: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      {[5, 4.5, 4, 3.5, 2.5, 1, 0].map((value) => (
        <div key={value} className="flex items-center gap-3">
          <Rating value={value} />
          <span className="text-xs text-slate-500 dark:text-slate-400">{value}</span>
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Rating value={4.5} count={128} size="sm" />
      <Rating value={4.5} count={128} size="md" />
      <Rating value={4.5} count={128} size="lg" />
    </div>
  ),
};

export const WithoutCount: Story = {
  args: { count: undefined },
  parameters: {
    docs: {
      description: {
        story: 'The label degrades cleanly to "Rated 4.5 out of 5" with no dangling ", reviews".',
      },
    },
  },
};

export const NoReviews: Story = {
  args: { value: 0, count: 0 },
};

/**
 * A named component, not an inline arrow in `render`. An anonymous arrow is not a React
 * component — Storybook may invoke it as a plain function, so hooks inside it are genuinely
 * fragile (and `rules-of-hooks` is right to flag it).
 */
function InteractiveRatingDemo() {
  const [value, setValue] = useState(0);

  return (
    <div className="flex flex-col items-start gap-3">
      <Rating value={value} interactive onChange={setValue} size="lg" />
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {value === 0 ? 'No rating selected.' : `You rated this ${value} out of 5.`}
      </p>
    </div>
  );
}

export const Interactive: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Tab to it — the whole group is **one** tab stop — then use ← / → to change the rating. Each star is a real radio with its own accessible name ("4 stars"), and hovering previews without committing.',
      },
    },
  },
  render: () => <InteractiveRatingDemo />,
};

export const InAProductCard: Story = {
  render: () => (
    <div className="max-w-56 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="mb-3 aspect-square rounded-lg bg-slate-100 dark:bg-slate-800" />
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Sony WH-1000XM5</p>
      <div className="mt-1.5">
        <Rating value={4.6} count={1284} size="sm" />
      </div>
    </div>
  ),
};
