import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebounce, useDebouncedCallback } from '../useDebounce';

/**
 * FAKE TIMERS are the whole point of this file. A real-timer test would have to `await
 * sleep(300)`, which makes the suite slow and — far worse — FLAKY, because a loaded CI box
 * can miss a 300ms deadline. `vi.useFakeTimers()` replaces setTimeout with a controllable
 * clock, so we advance time by exactly the amount we mean to and assert deterministically.
 *
 * Every timer advance is wrapped in `act()`: advancing the clock triggers `setState` from
 * outside React's event system, and without `act` React warns and the re-render may not have
 * been flushed by the time we assert.
 */
describe('useDebounce (value)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('returns the initial value immediately', () => {
    const { result } = renderHook(() => useDebounce('laptop', 300));
    expect(result.current).toBe('laptop');
  });

  it('does not update before the delay has elapsed', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'l' },
    });

    rerender({ value: 'la' });
    act(() => {
      vi.advanceTimersByTime(299);
    });

    expect(result.current).toBe('l');
  });

  it('updates once the delay has elapsed', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'l' },
    });

    rerender({ value: 'laptop' });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe('laptop');
  });

  it('resets the timer on every change — only the LAST value of a burst is emitted', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: '' },
    });

    // Simulate typing "usb" with 100ms between keystrokes: never a 300ms gap, so nothing
    // should be emitted mid-burst.
    for (const value of ['u', 'us', 'usb']) {
      rerender({ value });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(result.current).toBe('');
    }

    act(() => {
      vi.advanceTimersByTime(300);
    });

    // One emission, and it is the final value — not 'u', not 'us'.
    expect(result.current).toBe('usb');
  });

  it('honours a CHANGING delay', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: 'a', delay: 1000 } },
    );

    rerender({ value: 'b', delay: 50 });
    act(() => {
      vi.advanceTimersByTime(50);
    });

    // If the hook had captured the original 1000ms delay, this would still be 'a'.
    expect(result.current).toBe('b');
  });

  it('clears its timer on unmount (no setState into a dead component)', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    const { unmount, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'a' },
    });

    rerender({ value: 'b' });
    unmount();

    expect(clearSpy).toHaveBeenCalled();
    // Nothing should be pending: if the timer had survived, this would throw an act() warning.
    act(() => {
      vi.runAllTimers();
    });
  });
});

describe('useDebouncedCallback (function)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('invokes the callback once, with the last args, after the delay', () => {
    const spy = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(spy, 300));

    act(() => {
      result.current('a');
      result.current('ab');
      result.current('abc');
    });

    expect(spy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith('abc');
  });

  it('always calls the LATEST callback, without changing identity (the latest-ref pattern)', () => {
    const first = vi.fn();
    const second = vi.fn();

    const { result, rerender } = renderHook(({ cb }) => useDebouncedCallback(cb, 300), {
      initialProps: { cb: first },
    });

    const debouncedBefore = result.current;

    act(() => {
      result.current('go');
    });

    // The consumer re-renders with a brand new inline arrow — as every real caller does.
    rerender({ cb: second });

    // Identity is STABLE: had it changed, memoized children would re-render and, worse,
    // the pending timer would have been reset.
    expect(result.current).toBe(debouncedBefore);

    act(() => {
      vi.advanceTimersByTime(300);
    });

    // And the FRESH callback is the one that ran — no stale closure.
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('go');
  });

  it('cancel() drops the pending call', () => {
    const spy = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(spy, 300));

    act(() => {
      result.current('x');
      result.current.cancel();
      vi.advanceTimersByTime(1000);
    });

    expect(spy).not.toHaveBeenCalled();
  });

  it('flush() runs the pending call immediately', () => {
    const spy = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(spy, 300));

    act(() => {
      result.current('now');
      result.current.flush();
    });

    expect(spy).toHaveBeenCalledWith('now');

    // …and it does not fire a second time when the original timer would have elapsed.
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('cancels on unmount', () => {
    const spy = vi.fn();
    const { result, unmount } = renderHook(() => useDebouncedCallback(spy, 300));

    act(() => {
      result.current('leak?');
    });
    unmount();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(spy).not.toHaveBeenCalled();
  });
});
