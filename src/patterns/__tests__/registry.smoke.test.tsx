import { Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/context/AuthContext';
import { PATTERN_CATEGORIES, PATTERN_REGISTRY } from '../registry';

/**
 * A demo that does not render is worthless, and the pattern lab is large enough that a broken
 * demo could sit unnoticed behind a nav item nobody clicked. This mounts EVERY entry in the
 * registry — through its real `lazy()` boundary — and fails if any of them throws.
 *
 * It is a smoke test, not a behavioural one: the assertions in each demo's own comments are for
 * a human reading them. What this guarantees is that the human can actually get to the demo.
 */
describe('pattern registry', () => {
  it('has unique ids and known categories', () => {
    const ids = PATTERN_REGISTRY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const entry of PATTERN_REGISTRY) {
      expect(PATTERN_CATEGORIES).toContain(entry.category);
      expect(entry.title.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  // `lazy()` suspends on first render, so a Suspense boundary is mandatory — exactly what the
  // shell page must provide. If this test forgets it, React throws, which is the point.
  it.each(PATTERN_REGISTRY.map((entry) => [entry.id, entry] as const))(
    'renders <%s> without throwing',
    async (_id, entry) => {
      const { Component } = entry;

      render(
        <AuthProvider>
          <Suspense fallback={<p>loading…</p>}>
            <Component />
          </Suspense>
        </AuthProvider>,
      );

      await waitFor(() => {
        expect(screen.queryByText('loading…')).not.toBeInTheDocument();
      });
    },
    15_000,
  );
});
