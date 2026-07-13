import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useControllableState } from '../useControllableState';

describe('useControllableState — UNCONTROLLED mode (no `value` prop)', () => {
  it('starts at defaultValue and owns its own state', () => {
    const { result } = renderHook(() =>
      useControllableState<number>({ defaultValue: 1, name: 'QuantityStepper' }),
    );

    expect(result.current[0]).toBe(1);

    act(() => result.current[1](3));

    // The component updated ITSELF — no parent involved.
    expect(result.current[0]).toBe(3);
  });

  it('still calls onChange, so the parent can OBSERVE without driving', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState<number>({ defaultValue: 1, onChange }),
    );

    act(() => result.current[1](2));

    expect(onChange).toHaveBeenCalledWith(2);
    expect(result.current[0]).toBe(2);
  });

  it('supports the functional-update form', () => {
    const { result } = renderHook(() => useControllableState<number>({ defaultValue: 1 }));

    act(() => result.current[1]((q) => q + 1));
    act(() => result.current[1]((q) => q + 1));

    expect(result.current[0]).toBe(3);
  });

  it('ignores later changes to defaultValue (it is an INITIAL value, not a live one)', () => {
    const { result, rerender } = renderHook(
      ({ defaultValue }) => useControllableState<number>({ defaultValue }),
      { initialProps: { defaultValue: 1 } },
    );

    act(() => result.current[1](5));
    rerender({ defaultValue: 99 });

    expect(result.current[0]).toBe(5);
  });
});

describe('useControllableState — CONTROLLED mode (`value` prop present)', () => {
  it('renders the parent value and does NOT self-update; it reports up and waits', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState<number>({ value: 2, defaultValue: 1, onChange }),
    );

    expect(result.current[0]).toBe(2);

    act(() => result.current[1](3));

    // The parent was told…
    expect(onChange).toHaveBeenCalledWith(3);
    // …but until the parent sends a new `value` prop back down, the value is UNCHANGED.
    // This round trip is exactly what lets a parent reject or clamp the change.
    expect(result.current[0]).toBe(2);
  });

  it('reflects the new value once the parent passes it back down', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useControllableState<number>({ value, defaultValue: 1 }),
      { initialProps: { value: 2 } },
    );

    rerender({ value: 3 });
    expect(result.current[0]).toBe(3);
  });

  it('lets the parent CLAMP a change (the whole point of being controlled)', () => {
    // A quantity stepper capped at the available stock of 5.
    let parentValue = 4;
    const onChange = vi.fn((next: number) => {
      parentValue = Math.min(next, 5);
    });

    const { result, rerender } = renderHook(
      ({ value }) => useControllableState<number>({ value, defaultValue: 1, onChange }),
      { initialProps: { value: parentValue } },
    );

    act(() => result.current[1](9));
    rerender({ value: parentValue });

    expect(result.current[0]).toBe(5);
  });

  it('resolves a functional update against the PARENT value, not stale local state', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableState<number>({ value: 7, defaultValue: 1, onChange }),
    );

    act(() => result.current[1]((q) => q + 1));

    // 7 + 1, not defaultValue + 1.
    expect(onChange).toHaveBeenCalledWith(8);
  });

  it('`null` is a valid controlled value — only `undefined` means "uncontrolled"', () => {
    const { result } = renderHook(() =>
      useControllableState<string | null>({ value: null, defaultValue: 'audio' }),
    );

    expect(result.current[0]).toBeNull();
  });
});

describe('useControllableState — mode switching', () => {
  it('warns in dev when a component flips uncontrolled → controlled', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { rerender } = renderHook(
      ({ value }: { value?: string }) =>
        useControllableState<string>({ value, defaultValue: '', name: 'SearchInput' }),
      { initialProps: {} as { value?: string } },
    );

    rerender({ value: 'headphones' });

    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('UNCONTROLLED to CONTROLLED'),
    );

    error.mockRestore();
  });
});
