import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from './Avatar';

const meta = {
  title: 'UI/Avatar',
  component: Avatar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'A user avatar with an initials fallback — used on reviews and in the account menu.',
          '',
          '**Accessibility decisions:**',
          '',
          '- **The initials are `aria-hidden`; the full name goes to AT via `sr-only` text.** A screen reader handed "AL" will either spell it out letter by letter or mispronounce it as a word. The user should hear "Ada Lovelace" — which is the information the avatar is *standing in for*.',
          '- **When an image is present, `alt={name}`** — the image *is* the person, so it carries their name. Note the corollary: if you also render the name as text beside the avatar, this should become `alt=""`, because the same information announced twice is worse than announced once. That is a call the *consumer* makes about their layout, not one this component can make.',
          '',
          '**The failure path:** a 404 fires `onError` but leaves a broken-image icon on screen, so the failure has to be tracked in state and swapped to initials by hand. The `<img>` is keyed on `src`, so supplying a new URL resets the failed state rather than leaving the fallback permanently pinned.',
        ].join('\n'),
      },
    },
  },
  argTypes: {
    src: { control: 'text', description: 'Image URL. Null, undefined, or a 404 falls back to initials.' },
    name: {
      control: 'text',
      description: 'Required. Becomes the alt text AND the source of the initials.',
    },
    size: { control: 'radio', options: ['sm', 'md', 'lg'] },
  },
  args: { name: 'Ada Lovelace', size: 'md' },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

const PHOTO = 'https://i.pravatar.cc/150?img=47';

export const WithImage: Story = {
  args: { src: PHOTO },
};

export const InitialsFallback: Story = {
  args: { src: null },
  parameters: {
    docs: {
      description: {
        story:
          'No `src`. The visible "AL" is `aria-hidden`; a screen reader announces "Ada Lovelace".',
      },
    },
  },
};

export const BrokenImage: Story = {
  args: { src: 'https://example.invalid/definitely-not-an-image.png' },
  parameters: {
    docs: {
      description: {
        story:
          'The URL 404s. `onError` fires and the component swaps to initials — without that state, the browser would leave a broken-image icon sitting in the circle.',
      },
    },
  },
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <Avatar name="Ada Lovelace" size="sm" />
      <Avatar name="Ada Lovelace" size="md" />
      <Avatar name="Ada Lovelace" size="lg" />
      <Avatar name="Ada Lovelace" src={PHOTO} size="lg" />
    </div>
  ),
};

export const InitialsVariants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Two initials maximum — more is unreadable at 28px. A single-word name yields one letter; an empty name degrades to "?" rather than crashing.',
      },
    },
  },
  render: () => (
    <div className="flex items-center gap-4">
      <Avatar name="Ada Lovelace" />
      <Avatar name="Grace Brewster Murray Hopper" />
      <Avatar name="cher" />
      <Avatar name="" />
    </div>
  ),
};

export const InAReviewList: Story = {
  render: () => (
    <ul className="flex max-w-md flex-col gap-4">
      {[
        { name: 'Ada Lovelace', src: PHOTO, body: 'Noise cancelling is unreal on a flight.' },
        { name: 'Alan Turing', src: null, body: 'Comfortable, but the app is fiddly.' },
      ].map((review) => (
        <li key={review.name} className="flex gap-3">
          <Avatar name={review.name} src={review.src} />
          <div className="flex flex-col gap-0.5">
            {/* The name is rendered as text here too. In a layout like this the <img> alt
                would ideally be "" to avoid announcing the name twice — see the docs above. */}
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{review.name}</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">{review.body}</p>
          </div>
        </li>
      ))}
    </ul>
  ),
};
