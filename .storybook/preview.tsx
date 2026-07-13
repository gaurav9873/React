import type { Preview, Decorator } from '@storybook/react-vite';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider as ReduxProvider } from 'react-redux';
import { makeStore } from '../src/store';
import { createQueryClient } from '../src/lib/queryClient';
import { ToastProvider } from '../src/context/ToastContext';

// Tailwind's generated stylesheet. Without this import every story renders unstyled —
// Storybook builds its own bundle and knows nothing about the app's entry point.
import '../src/index.css';

/**
 * Components under test reach for context (router links, query hooks, the cart store,
 * toasts). Rather than making every story wrap itself, these decorators provide the whole
 * environment once — and each story gets a FRESH store and query client, so one story's
 * cart or cache can never leak into the next.
 *
 * MemoryRouter, not BrowserRouter: a story must not push onto the real browser history,
 * or clicking a link inside the preview iframe navigates the entire Storybook UI.
 */
const withProviders: Decorator = (Story) => {
  const store = makeStore([]);
  const queryClient = createQueryClient();

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ToastProvider>
            <Story />
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </ReduxProvider>
  );
};

/**
 * Drives the app's class-based dark mode from Storybook's own theme toolbar.
 *
 * The hook lives in a real, capitalised COMPONENT rather than directly in the decorator
 * arrow. A decorator is an ordinary function that happens to return JSX — React never
 * mounts it as a component, so a `useEffect` inside it is not attached to any fiber. It
 * may appear to work, and then break the moment Storybook re-invokes the decorator without
 * a re-render. `rules-of-hooks` flags this correctly; it is not a false positive to
 * silence, which is exactly why the fix is a component and not an eslint-disable comment.
 */
function ThemeFrame({ theme, children }: { theme: 'light' | 'dark'; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <div className="bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {children}
    </div>
  );
}

const withTheme: Decorator = (Story, context) => (
  <ThemeFrame theme={context.globals.theme as 'light' | 'dark'}>
    <Story />
  </ThemeFrame>
);

const preview: Preview = {
  decorators: [withTheme, withProviders],

  globalTypes: {
    theme: {
      description: 'Colour theme',
      toolbar: {
        icon: 'circlehollow',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },

  initialGlobals: { theme: 'light' },

  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },

    // 'error' fails the Vitest/CI run on any axe violation. That is the entire point of
    // wiring up the a11y addon: a warning nobody reads is not a quality gate.
    // Accessibility regressions should break the build like any other bug.
    a11y: {
      test: 'error',
    },
  },
};

export default preview;
