import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocalStorage } from '../useLocalStorage';

/**
 * The jsdom environment configured for this project exposes `window.localStorage` as an inert
 * object with no methods, so we install a real in-memory Storage first. That is not a
 * workaround for a broken hook — it is the normal shape of a storage test: you want a store
 * you can corrupt, blow the quota on, and spy on, which the real one does not let you do.
 */
function installMemoryStorage(): Storage {
  const map = new Map<string, string>();

  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value),
  };

  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage,
  });

  return storage;
}

interface Draft {
  city: string;
  postcode: string;
}

const EMPTY: Draft = { city: '', postcode: '' };
const KEY = 'checkout:draft';

describe('useLocalStorage', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = installMemoryStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    storage.clear();
  });

  it('falls back to the initial value when the key is absent', () => {
    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));
    expect(result.current[0]).toEqual(EMPTY);
  });

  it('lazily reads an existing value on mount', () => {
    storage.setItem(KEY, JSON.stringify({ city: 'Leeds', postcode: 'LS1' }));

    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    expect(result.current[0]).toEqual({ city: 'Leeds', postcode: 'LS1' });
  });

  it('reads storage ONCE on mount, not on every render (the lazy initialiser)', () => {
    const getItem = vi.spyOn(storage, 'getItem');

    const { rerender } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));
    const afterMount = getItem.mock.calls.length;

    rerender();
    rerender();

    // Passing `readFromStorage(key, fallback)` instead of `() => readFromStorage(...)` would
    // do a blocking, synchronous disk read on EVERY render and throw the result away.
    expect(getItem.mock.calls.length).toBe(afterMount);
  });

  it('persists on write and supports the functional-update form', () => {
    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => result.current[1]({ city: 'Bath', postcode: 'BA1' }));

    expect(result.current[0]).toEqual({ city: 'Bath', postcode: 'BA1' });
    expect(JSON.parse(storage.getItem(KEY)!)).toEqual({ city: 'Bath', postcode: 'BA1' });

    act(() => result.current[1]((prev) => ({ ...prev, postcode: 'BA2' })));

    expect(result.current[0]).toEqual({ city: 'Bath', postcode: 'BA2' });
  });

  it('survives corrupt JSON instead of throwing during render', () => {
    // Someone — an older build, a browser extension, a hand-edit — wrote a raw string here.
    storage.setItem(KEY, 'not json {{{');

    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    expect(result.current[0]).toEqual(EMPTY);
  });

  it('survives QuotaExceededError: React state still updates, only persistence fails', () => {
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => result.current[1]({ city: 'Ely', postcode: 'CB7' }));

    // The session keeps working; only the persistence was lost.
    expect(result.current[0]).toEqual({ city: 'Ely', postcode: 'CB7' });
  });

  it('syncs two hooks on the same key WITHIN one tab', () => {
    const a = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));
    const b = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => a.result.current[1]({ city: 'Hull', postcode: 'HU1' }));

    // This is precisely the case the browser's `storage` event does NOT cover — it fires only
    // in OTHER tabs. Without the hook's own same-tab CustomEvent, `b` would still read EMPTY.
    expect(b.result.current[0]).toEqual({ city: 'Hull', postcode: 'HU1' });
  });

  it('syncs from ANOTHER tab via the `storage` event', () => {
    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => {
      // Simulate the other tab having written, then the browser notifying this one.
      storage.setItem(KEY, JSON.stringify({ city: 'Perth', postcode: 'PH1' }));
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    });

    expect(result.current[0]).toEqual({ city: 'Perth', postcode: 'PH1' });
  });

  it('ignores `storage` events for other keys', () => {
    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => result.current[1]({ city: 'Derby', postcode: 'DE1' }));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    });

    expect(result.current[0]).toEqual({ city: 'Derby', postcode: 'DE1' });
  });

  it('remove() clears the key and resets to the initial value', () => {
    const { result } = renderHook(() => useLocalStorage<Draft>(KEY, EMPTY));

    act(() => result.current[1]({ city: 'Truro', postcode: 'TR1' }));
    act(() => result.current[2]());

    expect(result.current[0]).toEqual(EMPTY);
    expect(storage.getItem(KEY)).toBeNull();
  });
});
