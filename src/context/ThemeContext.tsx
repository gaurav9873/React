import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  /** What the user picked — including "follow my OS". */
  preference: ThemePreference;
  /** What is actually on screen right now, after resolving "system". */
  theme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);
ThemeContext.displayName = 'ThemeContext';

const STORAGE_KEY = 'shopsphere.theme';

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  } catch {
    // Safari private mode throws on localStorage. Fall through to the default.
  }
  return 'system';
}

function resolve(preference: ThemePreference): ResolvedTheme {
  if (preference !== 'system') return preference;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // The lazy initialiser form — `useState(() => ...)`, not `useState(readPreference())`.
  // The latter runs readPreference on EVERY render and throws the result away on all but
  // the first. Here that is a wasted localStorage read (a synchronous, main-thread call)
  // per render. This is the most common useState mistake in real codebases.
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [theme, setTheme] = useState<ResolvedTheme>(() => resolve(readPreference()));

  /**
   * useLayoutEffect, not useEffect — and this is the clearest real-world example of the
   * difference there is.
   *
   * useEffect runs AFTER the browser has painted. So the sequence would be:
   * paint in light mode -> effect runs -> add .dark -> repaint. The user sees a white
   * flash on every load of a dark-mode page. useLayoutEffect runs synchronously after
   * the DOM mutation but BEFORE paint, so the class is already there when the browser
   * paints for the first time. No flash.
   *
   * The trade-off is that it BLOCKS painting, so it must stay cheap — one classList
   * call is fine, a 200ms layout measurement loop is not. "useLayoutEffect for anything
   * the user would otherwise see flicker; useEffect for everything else."
   */
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    // Tells the browser to style native widgets (scrollbars, form controls) to match.
    root.style.colorScheme = theme;
  }, [theme]);

  // Keep following the OS while the preference is "system" — the user can flip their
  // laptop to dark mode with our tab already open, and the page should follow live.
  useEffect(() => {
    if (preference !== 'system') {
      setTheme(preference);
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setTheme(media.matches ? 'dark' : 'light');
    sync();

    media.addEventListener('change', sync);
    // Without this cleanup, every ThemeProvider remount adds another listener and none
    // are ever removed — the textbook effect-cleanup leak.
    return () => media.removeEventListener('change', sync);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persisting the theme is a nice-to-have, never a reason to break the toggle.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferenceState((current) => {
      const next: ThemePreference = resolve(current) === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ preference, theme, setPreference, toggleTheme }),
    [preference, theme, setPreference, toggleTheme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a <ThemeProvider>.');
  }
  return context;
}
