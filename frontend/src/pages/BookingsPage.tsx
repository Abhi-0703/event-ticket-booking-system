import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { ApiError } from '../api/client';
import { bookingsApi } from '../api/bookings';
import { useAsync } from '../hooks/useAsync';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';
import { useToast } from '../components/ui/useToast';
import { formatAmount, formatDateTime, hasStarted } from '../lib/format';
import { categoryLabel, type Booking } from '../types/api';

/**
 * Why this booking cannot be cancelled, or undefined if it can.
 *
 * The same three rules the API enforces, stated here so the UI can explain itself
 * rather than offering a button that fails.
 */
function cancellationBlockedBecause(booking: Booking): string | undefined {
  if (booking.status === 'CANCELLED') return 'Already cancelled';
  if (booking.event === undefined) return undefined;
  if (hasStarted(booking.event.startsAt)) return 'Event has started';

  return undefined;
}

export function BookingsPage() {
  const toast = useToast();
  const load = useCallback(() => bookingsApi.mine(), []);
  const { data: bookings, loading, error, reload } = useAsync(load);

  /** The booking awaiting confirmation, if the user has asked to cancel one. */
  const [confirming, setConfirming] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function cancel() {
    if (confirming === null) return;

    setCancelling(true);

    try {
      await bookingsApi.cancel(confirming.id);
      toast.success('Your booking has been cancelled and the tickets released.');
      setConfirming(null);
      reload();
    } catch (caught) {
      const message =
        caught instanceof ApiError
          ? caught.message
          : 'Something went wrong. Please try again.';

      // The dialog closes either way: the reason a cancellation failed is usually
      // that the booking's state has moved on, so the refreshed list is the answer.
      toast.error(message);
      setConfirming(null);
      reload();
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">My bookings</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Everything you’ve booked, including bookings you’ve cancelled.
        </p>
      </header>

      {error !== undefined ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && bookings === undefined ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : bookings !== undefined && bookings.length === 0 ? (
        <EmptyState
          title="You haven’t booked anything yet"
          description="When you book tickets, they’ll appear here."
          action={
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-400"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          {bookings?.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              onCancel={() => setConfirming(booking)}
            />
          ))}
        </ul>
      )}

      <Modal
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title="Cancel this booking?"
        description={
          confirming?.event !== undefined
            ? `${confirming.tickets} ticket${confirming.tickets === 1 ? '' : 's'} for ${confirming.event.name}.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)} disabled={cancelling}>
              Keep booking
            </Button>
            <Button variant="danger" onClick={() => void cancel()} loading={cancelling}>
              Cancel booking
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The tickets go back on sale immediately, and this cannot be undone — you would need to
          book again, if seats are still available.
        </p>
      </Modal>
    </div>
  );
}

function BookingRow({ booking, onCancel }: { booking: Booking; onCancel: () => void }) {
  const cancelled = booking.status === 'CANCELLED';
  const blocked = cancellationBlockedBecause(booking);

  return (
    <li
      className={`rounded-card border bg-white p-5 shadow-card dark:bg-slate-900 ${
        cancelled
          ? 'border-slate-200 opacity-70 dark:border-slate-800'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={cancelled ? 'neutral' : 'success'}>
              {cancelled ? 'Cancelled' : 'Confirmed'}
            </Badge>
            {booking.event !== undefined ? (
              <Badge tone="brand">{categoryLabel(booking.event.category)}</Badge>
            ) : null}
          </div>

          <h2
            className={`mt-3 text-lg font-semibold ${cancelled ? 'text-slate-500 line-through dark:text-slate-400' : ''}`}
          >
            {booking.event?.name ?? 'Event unavailable'}
          </h2>

          {booking.event !== undefined ? (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {booking.event.venue} · {formatDateTime(booking.event.startsAt)}
            </p>
          ) : null}

          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Booked {formatDateTime(booking.bookedAt)}
            {cancelled && booking.cancelledAt !== null
              ? ` · cancelled ${formatDateTime(booking.cancelledAt)}`
              : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-end justify-between gap-4 sm:flex-col sm:items-end">
          <div className="text-right">
            <p className="text-xl font-semibold tabular-nums">
              {formatAmount(booking.totalPrice)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
            </p>
          </div>

          {blocked === undefined ? (
            <Button variant="secondary" size="sm" onClick={onCancel}>
              Cancel booking
            </Button>
          ) : (
            // No button at all rather than a disabled one: there is nothing the
            // user can do here, so the state is stated as a fact.
            <span className="text-xs text-slate-400 dark:text-slate-500">{blocked}</span>
          )}
        </div>
      </div>
    </li>
  );
}
