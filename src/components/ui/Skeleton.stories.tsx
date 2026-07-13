import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProductCardSkeleton, Skeleton, SkeletonText } from './Skeleton';

const meta = {
  title: 'UI/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Shimmering placeholders shown while product data is in flight.',
          '',
          '**The accessibility decision that matters: every skeleton is `aria-hidden`.**',
          '',
          'A skeleton is a *visual* placeholder and nothing else. Without `aria-hidden`, a screen reader walks into a grid of twelve empty boxes and announces twelve meaningless blank groups — which is worse than silence, because the user now believes the page has finished loading and is simply empty.',
          '',
          'The loading state must instead be announced exactly once, from a live region elsewhere:',
          '',
          '```tsx',
          '<div role="status" className="sr-only">Loading products</div>',
          '<div aria-hidden>',
          '  {Array.from({ length: 12 }, (_, i) => <ProductCardSkeleton key={i} />)}',
          '</div>',
          '```',
          '',
          'Hidden pixels, one spoken sentence. See the **WithLiveRegion** story below.',
          '',
          '**The other decision:** `ProductCardSkeleton` deliberately mirrors the real card\'s geometry. A skeleton whose boxes are the wrong size causes a layout shift the instant data lands — which is exactly the CLS the skeleton existed to prevent.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Sizing is entirely up to the caller — the component only brings the shimmer.',
    },
  },
  args: { className: 'h-4 w-48' },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Shapes: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <Skeleton className="size-12 rounded-full" />
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-32 w-64" />
      <Skeleton className="h-10 w-28 rounded-lg" />
    </div>
  ),
};

export const Text: StoryObj<typeof SkeletonText> = {
  parameters: {
    docs: {
      description: {
        story: 'The last line is short, the way a real paragraph ends. Small detail, much less uncanny.' },
    },
  },
  render: () => (
    <div className="flex max-w-md flex-col gap-6">
      <SkeletonText lines={2} />
      <SkeletonText lines={4} />
    </div>
  ),
};

export const ProductCard: StoryObj<typeof ProductCardSkeleton> = {
  render: () => (
    <div className="max-w-56">
      <ProductCardSkeleton />
    </div>
  ),
};

export const ProductGrid: StoryObj<typeof ProductCardSkeleton> = {
  render: () => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  ),
};

export const WithLiveRegion: StoryObj<typeof ProductCardSkeleton> = {
  parameters: {
    docs: {
      description: {
        story:
          'The correct full pattern. The skeletons are hidden from assistive tech; a single `role="status"` region — visually hidden, so it costs no pixels — announces "Loading products" once. Turn on a screen reader and you hear one sentence, not eight empty boxes.',
      },
    },
  },
  render: () => (
    <div>
      <div role="status" className="sr-only">
        Loading products
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  ),
};
