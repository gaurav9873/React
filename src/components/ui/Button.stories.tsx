import type { Meta, StoryObj } from '@storybook/react-vite';
import { ShoppingCart, Trash2, ChevronRight } from 'lucide-react';
import { Button } from './Button';

const meta = {
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'The workhorse action control.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **`isLoading` sets both `disabled` and `aria-busy`.** The spinner is a purely visual signal; `aria-busy` is what tells assistive tech "this control is working". Without it a screen-reader user presses Save and hears nothing at all.',
          '- **We use the real `disabled` attribute, not `aria-disabled`.** That removes the button from the tab order — acceptable here because a loading button already has focus (the user just pressed it). The trade-off matters though: a disabled element is *not focusable*, so a screen-reader user tabbing a form never lands on it and never learns why it is unavailable. When the disabled state carries information the user must discover ("Checkout — fix 2 errors first"), the correct pattern is the inverse: keep it enabled and focusable, set `aria-disabled="true"`, and no-op the handler.',
          '- **`type` defaults to `"button"`.** A `<button>` inside a `<form>` with no `type` is a submit button and will silently submit it.',
          '- **Icons are `aria-hidden`.** They restate the label; announcing them would duplicate it. An icon-only button therefore still needs its own `aria-label`.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'outline', 'ghost', 'danger'],
      description: 'Visual weight. `danger` is reserved for destructive, irreversible actions.',
    },
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: 'Control height. `sm` for dense toolbars, `lg` for primary page CTAs.',
    },
    isLoading: {
      control: 'boolean',
      description: 'Swaps the leading icon for a spinner, and sets `disabled` + `aria-busy`.',
    },
    fullWidth: { control: 'boolean', description: 'Stretch to the container width.' },
    disabled: { control: 'boolean', description: 'Native disabled — removes it from the tab order.' },
    children: { control: 'text', description: 'The accessible name. Always give a button words.' },
    leftIcon: { control: false, description: 'Decorative icon before the label (`aria-hidden`).' },
    rightIcon: { control: false, description: 'Decorative icon after the label (`aria-hidden`).' },
  },
  args: {
    children: 'Add to cart',
    variant: 'primary',
    size: 'md',
    isLoading: false,
    fullWidth: false,
    disabled: false,
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const AllVariants: Story = {
  parameters: {
    docs: { description: { story: 'Every variant at the default size.' } },
  },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary">Primary</Button>
      <Button {...args} variant="secondary">Secondary</Button>
      <Button {...args} variant="outline">Outline</Button>
      <Button {...args} variant="ghost">Ghost</Button>
      <Button {...args} variant="danger">Delete</Button>
    </div>
  ),
};

export const AllSizes: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} size="sm">Small</Button>
      <Button {...args} size="md">Medium</Button>
      <Button {...args} size="lg">Large</Button>
    </div>
  ),
};

export const WithIcons: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} leftIcon={<ShoppingCart className="size-4" />}>Add to cart</Button>
      <Button {...args} variant="outline" rightIcon={<ChevronRight className="size-4" />}>
        Continue
      </Button>
      <Button {...args} variant="danger" leftIcon={<Trash2 className="size-4" />}>
        Remove
      </Button>
    </div>
  ),
};

export const Loading: Story = {
  args: { isLoading: true, children: 'Placing order' },
  parameters: {
    docs: {
      description: {
        story:
          'Inspect the DOM: the button carries `disabled` **and** `aria-busy="true"`. The spinner inside passes `label=""` so it does not announce a second time — `aria-busy` already said it.',
      },
    },
  },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary" />
      <Button {...args} variant="secondary" />
      <Button {...args} variant="outline" />
      <Button {...args} variant="danger" />
    </div>
  ),
};

export const Disabled: Story = {
  args: { disabled: true },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <Button {...args} variant="primary">Primary</Button>
      <Button {...args} variant="outline">Outline</Button>
      <Button {...args} variant="danger">Delete</Button>
    </div>
  ),
};

export const FullWidth: Story = {
  args: { fullWidth: true, size: 'lg', children: 'Proceed to checkout' },
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
};
