import type { Meta, StoryObj } from '@storybook/react-vite';
import { Mail, Search } from 'lucide-react';
import { Input } from './Input';

const meta = {
  title: 'UI/Input',
  component: Input,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A text field with the accessibility wiring done properly. This is the reference implementation the other form controls (Textarea, Select, Checkbox) copy.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **`useId()` for the id — not `Math.random()`, not an array index.** A random id differs between the SSR render and hydration, which breaks the `<label for>` / `id` pair and throws a hydration mismatch. An index-based id (`"input-0"`) collides the moment two forms render on one page, and a duplicate `id` means the label silently binds to the *first* match — the wrong field. `useId` is stable across renders, unique per instance, and SSR-safe by construction.',
          '- **`aria-describedby` is what actually delivers the error.** Visually, proximity does the work: the red text is right under the box, so you know it belongs to it. A screen reader has no proximity. Focus lands on the input, it reads the name and value, and stops — the error is just some other paragraph elsewhere in the DOM and the user is told *nothing*. `aria-describedby` is the only thing that welds them together. It takes a space-separated id list, so hint and error are both attached: "At least 8 characters. Password is too short."',
          '- **`role="alert"` on the error** covers the other moment. `aria-describedby` only helps when the user visits the field; an error that appears on submit, while focus is elsewhere, needs an assertive live region to interrupt and announce itself.',
          '- **`aria-invalid`** puts the field into the invalid state in the a11y tree. A red border alone is invisible to AT *and* fails WCAG 1.4.1 for colour-blind sighted users.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    label: { control: 'text', description: 'Required. Rendered in a real `<label htmlFor>`.' },
    error: {
      control: 'text',
      description: 'Sets `aria-invalid`, renders a `role="alert"`, and joins `aria-describedby`.',
    },
    hint: {
      control: 'text',
      description: 'Persistent helper text, wired into `aria-describedby`. Hidden while an error shows.',
    },
    required: { control: 'boolean', description: 'Native `required` plus a visual asterisk.' },
    disabled: { control: 'boolean' },
    type: { control: 'select', options: ['text', 'email', 'password', 'search', 'number'] },
    placeholder: {
      control: 'text',
      description: 'Never a substitute for a label — it vanishes on input and fails contrast.',
    },
    leftIcon: { control: false, description: 'Decorative leading icon.' },
  },
  args: {
    label: 'Email address',
    placeholder: 'you@example.com',
    type: 'email',
  },
  decorators: [(Story) => <div className="max-w-sm"><Story /></div>],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithHint: Story = {
  args: { label: 'Password', type: 'password', hint: 'At least 8 characters.', placeholder: '' },
};

export const WithError: Story = {
  args: {
    label: 'Email address',
    error: 'Enter a valid email address.',
    defaultValue: 'not-an-email',
  },
  parameters: {
    docs: {
      description: {
        story:
          'Inspect the input: `aria-invalid="true"` and `aria-describedby` pointing at the error paragraph, which itself carries `role="alert"`.',
      },
    },
  },
};

export const WithHintAndError: Story = {
  args: {
    label: 'Password',
    type: 'password',
    hint: 'At least 8 characters.',
    error: 'Password is too short.',
    defaultValue: 'abc',
    placeholder: '',
  },
  parameters: {
    docs: {
      description: {
        story:
          'The hint is visually replaced by the error to keep the field compact — but note that when both are present `aria-describedby` is built to carry *both* ids. Here only the error renders, so only its id is referenced: pointing `aria-describedby` at an element that does not exist is a dangling reference and some screen readers then announce nothing at all.',
      },
    },
  },
};

export const Required: Story = {
  args: { label: 'Full name', required: true, type: 'text', placeholder: 'Ada Lovelace' },
};

export const WithLeftIcon: Story = {
  args: { label: 'Search products', type: 'search', placeholder: 'Wireless headphones…', leftIcon: <Search className="size-4" /> },
};

export const Disabled: Story = {
  args: { label: 'Email address', disabled: true, defaultValue: 'locked@example.com', leftIcon: <Mail className="size-4" /> },
};

export const FormExample: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Several fields on one page — each gets its own `useId`, so no ids collide.',
      },
    },
  },
  render: () => (
    <form className="flex flex-col gap-4">
      <Input label="Full name" required placeholder="Ada Lovelace" />
      <Input label="Email address" type="email" required leftIcon={<Mail className="size-4" />} placeholder="you@example.com" />
      <Input label="Password" type="password" hint="At least 8 characters." />
      <Input label="Coupon" hint="Optional." error="That coupon has expired." defaultValue="SUMMER20" />
    </form>
  ),
};
