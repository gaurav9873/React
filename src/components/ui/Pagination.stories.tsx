import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Pagination } from './Pagination';

const meta = {
  title: 'UI/Pagination',
  component: Pagination,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'An ellipsis-truncated page window: `1 … 4 5 [6] 7 8 … 20`.',
          '',
          '### Accessibility decisions',
          '',
          '- **`<nav aria-label="Pagination">`.** A page routinely has several `navigation` landmarks (primary nav, footer, breadcrumbs, this). A screen reader lists them all, and unlabelled they are four identical entries called "navigation". The label is how the user tells them apart.',
          '- **`aria-current="page"` on the active page.** This is the *only* thing that tells a screen-reader user which page they are on — the brand-600 fill is invisible to them. It also beats `aria-selected`, which belongs to the tabs/listbox patterns, not to navigation.',
          '- **Every page button has an `aria-label`** ("Go to page 7"), because a button whose entire content is the numeral "7" announces as "7, button" — accurate, and useless.',
          '- **Prev/Next are `disabled` at the bounds, not hidden.** A control that disappears makes the whole row shift sideways under the user\'s cursor or focus. Disabled keeps the layout stable and still says "you cannot go back from page 1".',
          '- **The ellipsis is `aria-hidden`.** The pages it elides are still reachable via Prev/Next, and "horizontal ellipsis" is not information.',
          '',
          '### Why the window is computed in `useMemo`',
          '',
          'Not cargo-cult. Two reasons, in order of importance:',
          '',
          '1. **Referential stability.** The result is an *array*. Without memoisation every parent render produces a brand-new array identity, which defeats `React.memo` on anything downstream and re-fires any effect depending on it. That is the real cost — and it does not show up in a profiler as "this loop is slow", it shows up as unrelated subtrees mysteriously re-rendering.',
          '2. The computation itself is cheap, but it runs on **every keystroke in the search box above it**. Free beats cheap when the dependency list is this small and this obviously correct: `[page, totalPages, siblingCount]` — precisely the inputs that can change the window.',
          '',
          '`getPaginationRange` is exported as a pure function so the branching can be unit-tested without a DOM.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    page: { control: { type: 'number', min: 1 }, description: '1-based current page.' },
    totalPages: { control: { type: 'number', min: 1 }, description: 'Renders nothing when ≤ 1.' },
    siblingCount: {
      control: { type: 'number', min: 0, max: 3 },
      description: 'Pages shown either side of the current one.',
    },
    onPageChange: { control: false },
  },
  args: { page: 6, totalPages: 20, siblingCount: 1, onPageChange: () => {} },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Stateful wrapper — pagination is meaningless without a page that actually changes. */
function PaginationDemo({
  totalPages = 20,
  siblingCount = 1,
  initialPage = 6,
}: {
  totalPages?: number;
  siblingCount?: number;
  initialPage?: number;
}) {
  const [page, setPage] = useState(initialPage);

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Page {page} of {totalPages}
      </p>
      <Pagination
        page={page}
        totalPages={totalPages}
        siblingCount={siblingCount}
        onPageChange={setPage}
      />
    </div>
  );
}

export const Default: Story = {
  render: () => <PaginationDemo />,
};

export const MiddleWindow: Story = {
  parameters: {
    docs: { description: { story: 'Both ellipses: `1 … 5 6 7 … 20`.' } },
  },
  render: () => <PaginationDemo initialPage={6} />,
};

export const NearStart: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'No left ellipsis. An ellipsis is only rendered when it actually elides something — `1 … 3` would *hide* page 2 behind a "…" wider than the number it replaced. Requiring a gap of ≥ 2 keeps it honest.',
      },
    },
  },
  render: () => <PaginationDemo initialPage={2} />,
};

export const NearEnd: Story = {
  render: () => <PaginationDemo initialPage={19} />,
};

export const FewPages: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Fewer pages than slots — no truncation is possible, so every page is shown. Skipping this guard is the classic bug: you end up rendering `1 … 2 3 4 … 5`, an ellipsis hiding nothing.',
      },
    },
  },
  render: () => <PaginationDemo totalPages={5} initialPage={3} />,
};

export const SinglePage: Story = {
  parameters: {
    docs: { description: { story: 'Renders `null`. Navigation with nowhere to go is noise.' } },
  },
  render: () => (
    <div className="text-sm text-slate-500 dark:text-slate-400">
      <PaginationDemo totalPages={1} initialPage={1} />
      (Nothing rendered above — that is correct.)
    </div>
  ),
};

export const MoreSiblings: Story = {
  args: { siblingCount: 2 },
  render: () => <PaginationDemo siblingCount={2} />,
};

export const KeyboardInteraction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Verifies the landmark, `aria-current="page"` moving with the selection, and Prev being disabled at the lower bound.',
      },
    },
  },
  render: () => <PaginationDemo initialPage={1} totalPages={20} />,
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'Pagination' });
    const withinNav = within(nav);

    await step('Prev is disabled at the lower bound', async () => {
      await expect(withinNav.getByRole('button', { name: /previous/i })).toBeDisabled();
      await expect(withinNav.getByRole('button', { name: /next/i })).toBeEnabled();
    });

    await step('aria-current marks the active page', async () => {
      await expect(withinNav.getByRole('button', { name: 'Go to page 1' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(
        withinNav.getByRole('button', { name: 'Go to page 2' }),
      ).not.toHaveAttribute('aria-current');
    });

    await step('Activating a page from the keyboard moves aria-current with it', async () => {
      const page3 = withinNav.getByRole('button', { name: 'Go to page 3' });
      page3.focus();
      await userEvent.keyboard('{Enter}');

      await expect(withinNav.getByRole('button', { name: 'Go to page 3' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      await expect(
        withinNav.getByRole('button', { name: 'Go to page 1' }),
      ).not.toHaveAttribute('aria-current');
      // Now off the lower bound, Prev becomes available again.
      await expect(withinNav.getByRole('button', { name: /previous/i })).toBeEnabled();
    });
  },
};
