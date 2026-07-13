import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/**
 * The Node-side MSW server, for jsdom tests.
 *
 * A test file opts in with:
 *
 *   beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
 *   afterEach(() => server.resetHandlers())
 *   afterAll(() => server.close())
 *
 * Two of those three lines matter more than they look:
 *
 * `onUnhandledRequest: 'error'` makes an un-mocked request FAIL the test instead of
 * silently hitting the real network. Without it, a typo'd URL just… hangs, and you spend
 * twenty minutes wondering why `findByText` timed out.
 *
 * `resetHandlers()` between tests undoes any per-test override (`server.use(...)` for a
 * 500, say). Skip it and one test's simulated outage leaks into the next, producing a
 * suite that passes alone and fails in CI — the worst possible failure mode.
 */
export const server = setupServer(...handlers);
