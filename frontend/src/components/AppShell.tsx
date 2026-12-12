import { NavLink, Outlet } from 'react-router-dom';

import { useAuth } from '../auth/useAuth';
import { Button } from './ui/Button';

/**
 * The frame around every signed-in page.
 *
 * A hard rule under the header and another above the content, so the page reads as
 * a ruled grid rather than a stack of floating panels.
 */
export function AppShell() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-8">
          <NavLink to="/" className="shrink-0" aria-label="Ticketing, home">
            <span className="font-mono text-base font-bold tracking-tight">
              <span className="text-accent">//</span>
              {/* The wordmark is dropped below `sm`: with three nav items and the
                  sign-out button it overflows the header at 375px. */}
              <span className="hidden sm:inline"> Ticketing</span>
            </span>
          </NavLink>

          <nav className="flex flex-1 items-center gap-1 sm:gap-2" aria-label="Main">
            <HeaderLink to="/">Events</HeaderLink>
            {/* "My bookings" is too wide at 375px once Manage is also present, so
                the possessive is dropped on small screens rather than clipped. */}
            <HeaderLink to="/bookings" shortLabel="Bookings">
              My bookings
            </HeaderLink>
            {isAdmin ? <HeaderLink to="/admin/events">Manage</HeaderLink> : null}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {user !== null ? (
              <span className="hidden font-mono text-xs text-muted md:block">
                {user.name}
                {isAdmin ? <span className="ml-2 text-accent">[admin]</span> : null}
              </span>
            ) : null}

            <Button variant="secondary" size="sm" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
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
        `label-mono px-1 py-2 whitespace-nowrap transition sm:px-2 ${
          isActive
            ? 'text-ink underline decoration-accent decoration-2 underline-offset-[6px]'
            : 'text-muted hover:text-ink'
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
