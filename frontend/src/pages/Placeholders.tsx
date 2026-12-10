import { Link } from 'react-router-dom';

import { EmptyState } from '../components/ui/States';

/**
 * Temporary screens for routes whose features arrive in Phases 9–11.
 *
 * They exist now so the router, the guards and the shell can be exercised as a whole
 * rather than tested on faith. Each is replaced by its real page in turn.
 */

function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <EmptyState
      title={title}
      description={`This screen is built in ${phase}. The routing, session and layout around it are already in place.`}
    />
  );
}

export function EventsPage() {
  return <ComingSoon title="Events" phase="Phase 9" />;
}

export function BookingsPage() {
  return <ComingSoon title="My bookings" phase="Phase 10" />;
}

export function AdminEventsPage() {
  return <ComingSoon title="Manage events" phase="Phase 11" />;
}

export function RegisterPage() {
  return <ComingSoon title="Create an account" phase="Phase 9" />;
}

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">We can’t find that page</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500 dark:text-slate-400">
        The link may be out of date, or the page may have moved.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-400"
      >
        Back to events
      </Link>
    </div>
  );
}
