import { NavLink, Outlet } from 'react-router-dom';

import { useAuth } from '../auth/useAuth';
import { Button } from './ui/Button';

/**
 * The frame around every signed-in page: header, navigation, and the content slot.
 *
 * Mobile first — at narrow widths the brand wordmark hides and the navigation keeps
 * its touch targets, rather than collapsing into a menu that would cost a tap for
 * only three links.
 */
export function AppShell() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-6">
          <NavLink to="/" className="flex shrink-0 items-center gap-2" aria-label="Ticketing, home">
            <TicketMark />
            <span className="hidden text-base font-semibold tracking-tight sm:block">
              Ticketing
            </span>
          </NavLink>

          <nav className="flex flex-1 items-center gap-0.5 sm:gap-1" aria-label="Main">
            <HeaderLink to="/">Events</HeaderLink>
            {/* "My bookings" is too wide at 375px once Manage is also present, so
                the possessive is dropped on small screens rather than clipped. */}
            <HeaderLink to="/bookings" shortLabel="Bookings">
              My bookings
            </HeaderLink>
            {isAdmin ? <HeaderLink to="/admin/events">Manage</HeaderLink> : null}
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            {user !== null ? (
              <span className="hidden text-sm text-slate-500 md:block dark:text-slate-400">
                {user.name}
                {isAdmin ? (
                  <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    Admin
                  </span>
                ) : null}
              </span>
            ) : null}

            <Button variant="ghost" size="sm" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}

function HeaderLink({
  to,
  children,
  shortLabel,
}: {
  to: string;
  children: string;
  shortLabel?: string;
}) {
  return (
    <NavLink
      to={to}
      // `end` so "/" is only active on the dashboard itself, not every route.
      end={to === '/'}
      className={({ isActive }) =>
        // nowrap: at 375px "My bookings" would otherwise wrap onto two lines and
        // push the header past its fixed height.
        `rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap transition sm:px-3 ${
          isActive
            ? 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
        }`
      }
    >
      {shortLabel === undefined ? (
        children
      ) : (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{children}</span>
        </>
      )}
    </NavLink>
  );
}

function TicketMark() {
  return (
    <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white dark:bg-brand-500">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
        <path
          d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a3 3 0 0 0 0 6v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a3 3 0 0 0 0-6V8Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M14 7v10" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2 2.5" />
      </svg>
    </span>
  );
}
