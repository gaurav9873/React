import { useState, type ReactNode } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { store } from '@/store';
import { createQueryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';

/**
 * All the app-wide providers, composed in one place.
 *
 * ORDER MATTERS, and it is not arbitrary — each provider can only use what is ABOVE it:
 *
 *   ReduxProvider      no dependencies
 *   QueryClientProvider  no dependencies
 *   ThemeProvider      no dependencies
 *   ToastProvider      no dependencies, but must be above AuthProvider if auth ever toasts
 *   AuthProvider       calls the API, whose interceptor may need to force a logout
 *
 * If AuthProvider sat above QueryClientProvider, any `useQuery` inside it would throw
 * "No QueryClient set". That class of runtime error is why the nesting is documented
 * rather than left for the next person to rediscover.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  /**
   * The QueryClient is created in state, NOT at module scope.
   *
   * Module scope would mean ONE client shared by every consumer of this module. In a
   * browser SPA that happens to be fine — but in tests it means test A's cached products
   * leak into test B, and under SSR it means one user's cache is served to another user.
   * Creating it in `useState` gives each provider instance its own client, which is
   * correct in all three environments. Note the LAZY initialiser: `useState(createQueryClient)`
   * and not `useState(createQueryClient())` — the latter constructs a throwaway client on
   * every single render.
   */
  const [queryClient] = useState(createQueryClient);

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              {children}
              {/* Tree-shaken out of production builds — `import.meta.env.DEV` is a
                  compile-time constant, so the bundler eliminates the whole branch. */}
              {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ReduxProvider>
  );
}
