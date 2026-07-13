import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Menu,
  X,
  Sun,
  Moon,
  User,
  LogOut,
  LayoutDashboard,
  Package,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useAppDispatch, useAppSelector } from '@/store';
import { openCart, selectCartCount } from '@/store/cartSlice';
import { useOnClickOutside } from '@/hooks';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui';
import { useRef } from 'react';

const NAV_LINKS = [
  { to: '/products', label: 'Shop' },
  { to: '/products/infinite', label: 'Infinite scroll' },
  { to: '/concepts', label: 'Concepts lab' },
] as const;

export function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  /**
   * This subscribes to the derived COUNT, not to `state.cart.lines`.
   *
   * Subscribing to `lines` would re-render the whole header every time any line's
   * quantity changed — even though the badge shows the same number. Because
   * `selectCartCount` is a memoized selector returning a primitive, react-redux compares
   * the result with Object.is, sees the same number, and skips the re-render entirely.
   * That is the concrete, demonstrable reason to prefer Redux selectors over Context for
   * frequently-updating shared state.
   */
  const cartCount = useAppSelector(selectCartCount);

  const [isMobileOpen, setMobileOpen] = useState(false);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useOnClickOutside(menuRef, () => setMenuOpen(false));

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
      {/* The skip link is the first focusable thing on the page. A keyboard user can jump
          straight to the content instead of tabbing through the entire nav on every page
          — WCAG 2.4.1. It is invisible until focused (see .skip-link in index.css). */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4"
      >
        <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">
            <ShoppingBag className="size-4" aria-hidden />
          </span>
          <span className="text-lg tracking-tight">ShopSphere</span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => (
            <li key={link.to}>
              {/* NavLink gives us the active state for free, and `aria-current="page"` is
                  what tells a screen reader which link is the current one. */}
              <NavLink
                to={link.to}
                end={link.to === '/products'}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition',
                    isActive
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <span aria-current={isActive ? 'page' : undefined}>{link.label}</span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-10 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? (
              <Sun className="size-5" aria-hidden />
            ) : (
              <Moon className="size-5" aria-hidden />
            )}
          </button>

          <button
            type="button"
            onClick={() => dispatch(openCart())}
            className="relative grid size-10 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            // The label carries the count, because the visual badge is not announced.
            aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`}
          >
            <ShoppingBag className="size-5" aria-hidden />
            {cartCount > 0 && (
              <span
                aria-hidden
                className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-brand-600 text-[11px] font-semibold text-white"
              >
                {cartCount > 9 ? '9+' : cartCount}
              </span>
            )}
          </button>

          {isAuthenticated ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="ml-1 flex items-center gap-2 rounded-lg p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                aria-label="Account menu"
              >
                <Avatar src={user?.avatarUrl ?? null} name={user?.name ?? ''} size="sm" />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                    <p className="truncate text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>

                  <MenuLink to="/profile" icon={User} onClick={() => setMenuOpen(false)}>
                    Profile
                  </MenuLink>
                  <MenuLink to="/orders" icon={Package} onClick={() => setMenuOpen(false)}>
                    My orders
                  </MenuLink>

                  {/* Conditionally hiding the admin link is UX, not security — the server
                      rejects a non-admin regardless of what the UI renders. */}
                  {isAdmin && (
                    <MenuLink
                      to="/admin"
                      icon={LayoutDashboard}
                      onClick={() => setMenuOpen(false)}
                    >
                      Admin dashboard
                    </MenuLink>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-rose-600 transition hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="ml-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
            >
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="grid size-10 place-items-center rounded-lg text-slate-600 md:hidden dark:text-slate-400"
            aria-label={isMobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMobileOpen}
          >
            {isMobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      {isMobileOpen && (
        <ul className="border-t border-slate-200 px-4 py-2 md:hidden dark:border-slate-800">
          {NAV_LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium"
              >
                <FlaskConical className="size-4 opacity-50" aria-hidden />
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}

function MenuLink({
  to,
  icon: Icon,
  onClick,
  children,
}: {
  to: string;
  icon: typeof User;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-slate-50 dark:hover:bg-slate-800"
    >
      <Icon className="size-4 opacity-60" aria-hidden />
      {children}
    </Link>
  );
}
