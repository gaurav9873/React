import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// RTL mounts into a real DOM; without an explicit unmount the next test inherits the
// previous test's tree and queries start matching stale nodes.
afterEach(() => {
  cleanup();
});

// jsdom implements neither of these, and both are used by real components in this app
// (useMediaQuery, useIntersectionObserver, the infinite-scroll sentinel). Stubbing them
// here rather than per-test keeps the mocks in one place.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});

class MockIntersectionObserver {
  readonly root: Element | null = null;
  readonly rootMargin: string = '';
  readonly thresholds: readonly number[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn((): IntersectionObserverEntry[] => []);
}

vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
vi.stubGlobal('ResizeObserver', class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
});

// jsdom has no layout engine, so scrollTo is undefined and router navigations throw.
vi.stubGlobal('scrollTo', vi.fn());
