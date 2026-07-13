import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderWithProviders, screen, waitFor, within } from '@/test/renderWithProviders';
import { server } from '@/test/msw/server';
import { CatalogPage } from './CatalogPage';

/**
 * An INTEGRATION test, not a unit test — and that is a deliberate choice worth defending.
 *
 * The valuable thing about the catalogue is not any single component; it is that the URL,
 * the filter hook, React Query, the API client and the grid all agree with one another.
 * A unit test of `<SearchBar>` that asserts "onChange fires with the typed text" tells you
 * nothing about whether typing actually filters the products — which is the only behaviour
 * a user has ever cared about.
 *
 * So this test drives the real components through real user actions (`userEvent`), lets a
 * real axios request go out, and answers it with MSW at the network boundary. Nothing in
 * the app under test is mocked. It is the "testing trophy" argument in practice:
 * integration tests are where the confidence-per-line is highest.
 *
 * Notice too that every query below is `getByRole` / `getByLabelText` — never a CSS class
 * or a test id. Querying by role is a free accessibility assertion: if `getByRole('button',
 * { name: /add to cart/i })` cannot find your button, then neither can a screen reader,
 * and the test has caught a real bug rather than a cosmetic one.
 */

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('CatalogPage', () => {
  it('renders the products returned by the API', async () => {
    renderWithProviders(<CatalogPage />, { route: '/products' });

    // findBy* = getBy* + waitFor. It retries until the element appears or times out, which
    // is exactly what you need for something that arrives over the network. Using getBy*
    // here would fail instantly, before the fetch had resolved.
    expect(
      await screen.findByRole('heading', { name: /aurora mechanical keyboard/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: /terracotta pour-over set/i }),
    ).toBeInTheDocument();
  });

  it('filters the grid as the user types, debounced through the URL', async () => {
    const { user } = renderWithProviders(<CatalogPage />, { route: '/products' });

    await screen.findByRole('heading', { name: /aurora mechanical keyboard/i });

    await user.type(screen.getByRole('searchbox'), 'pour-over');

    // The search text is debounced into the URL, so the refetch is not immediate.
    // waitFor polls until the assertion passes rather than guessing at a sleep duration —
    // an arbitrary `await sleep(400)` is how you get a test that is green on your laptop
    // and flaky in CI.
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /aurora mechanical keyboard/i }),
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { name: /terracotta pour-over set/i }),
    ).toBeInTheDocument();
  });

  it('shows an empty state when nothing matches', async () => {
    const { user } = renderWithProviders(<CatalogPage />, { route: '/products' });

    await screen.findByRole('heading', { name: /aurora mechanical keyboard/i });
    await user.type(screen.getByRole('searchbox'), 'xyzzy-no-such-product');

    // Scoped to a heading rather than a bare text match, because "no products" legitimately
    // appears TWICE: once in the visible empty state, and once in the polite live region
    // that announces the result count to a screen reader. An ambiguous `findByText` fails
    // with "found multiple elements" — which is Testing Library working as intended, not an
    // obstacle to route around with `getAllBy*[0]`.
    expect(
      await screen.findByRole('heading', { name: /no products match/i }),
    ).toBeInTheDocument();
  });

  it('adds a product to the Redux cart when Add to cart is clicked', async () => {
    // The store is returned by the render helper, so the test can assert against the REAL
    // reducer's output — not against a spy that only proves a function was called.
    const { user, store } = renderWithProviders(<CatalogPage />, { route: '/products' });

    const card = await screen.findByRole('article', { name: /aurora mechanical keyboard/i });

    // The button's accessible name is "Add Aurora Mechanical Keyboard to cart", not a bare
    // "Add to cart" — deliberately, because a screen-reader user tabbing a 60-card grid
    // would otherwise hear "Add to cart, button" sixty times with nothing to tell them
    // apart. The test asserts the accessible name the user actually gets.
    await user.click(within(card).getByRole('button', { name: /add .* to cart/i }));

    await waitFor(() => {
      expect(store.getState().cart.lines).toHaveLength(1);
    });
    expect(store.getState().cart.lines[0]).toMatchObject({ productId: 1, quantity: 1 });
  });

  it('surfaces a retryable error state when the API fails', async () => {
    // Overriding a handler for ONE test is the pattern for exercising a failure path.
    // `server.resetHandlers()` in afterEach puts the happy path back, so this simulated
    // outage cannot leak into the next test.
    server.use(
      http.get('/api/products', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Database is on fire' } },
          { status: 500 },
        ),
      ),
    );

    renderWithProviders(<CatalogPage />, { route: '/products' });

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again|retry/i })).toBeInTheDocument();
  });
});
