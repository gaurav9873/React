import { type ReactElement, type ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider as ReduxProvider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { makeStore, type AppStore } from '@/store';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import type { CartLine } from '@/store/cartSlice';

/**
 * A custom `render` that wraps the component under test in every provider the real app
 * gives it.
 *
 * Without this, any component that calls `useSelector`, `useQuery` or `Link` throws the
 * moment you render it in a test — and the usual reaction is to reach for a mock. That is
 * the wrong instinct: mocking the store means you are no longer testing the component's
 * real integration with it, and the test passes while the app is broken. Providing the
 * REAL store and a REAL query client (just scoped to this one test) keeps the test honest.
 *
 * Every test gets a FRESH store and a FRESH QueryClient. Sharing them across tests is a
 * classic source of the flakiest bugs there are: test A adds an item to the cart, test B
 * asserts the cart is empty, and B passes or fails depending on the order the runner
 * happened to pick.
 */

interface Options extends Omit<RenderOptions, 'wrapper'> {
  /** Seed the cart, so a test can start from "3 items already in the basket". */
  cartLines?: CartLine[];
  /** The URL the MemoryRouter starts at — for testing a route with params. */
  route?: string;
  /** When the component under test reads route params, mount it under a path pattern. */
  path?: string;
}

export function renderWithProviders(
  ui: ReactElement,
  { cartLines = [], route = '/', path, ...renderOptions }: Options = {},
) {
  const store: AppStore = makeStore(cartLines);

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Retries turn a deliberate "the API returned 500" test into a 3-attempt,
        // exponentially-backed-off wait that eventually times out and fails for the wrong
        // reason. Off in tests, always.
        retry: false,
        // Keep every query fresh so a test never reads another test's cached data.
        staleTime: 0,
        gcTime: Infinity,
      },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <MemoryRouter initialEntries={[route]}>
                {path ? (
                  <Routes>
                    <Route path={path} element={children} />
                  </Routes>
                ) : (
                  children
                )}
              </MemoryRouter>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ReduxProvider>
    );
  }

  return {
    // `userEvent.setup()` is returned so tests never have to remember to call it.
    // Prefer userEvent over fireEvent: `fireEvent.click` dispatches one synthetic click,
    // whereas `user.click` reproduces what a real user's click actually generates —
    // pointerdown, mousedown, focus, pointerup, mouseup, click. That difference is exactly
    // what catches a button that is unreachable because something invisible overlays it.
    user: userEvent.setup(),
    store,
    queryClient,
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  };
}

// Re-export everything from RTL so a test file has a single import site.
export * from '@testing-library/react';
