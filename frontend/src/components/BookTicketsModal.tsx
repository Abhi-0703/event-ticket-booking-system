import { useState } from 'react';

import { ApiError } from '../api/client';
import { bookingsApi } from '../api/bookings';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { useToast } from './ui/useToast';
import { formatAmount, formatDateTime, formatPrice } from '../lib/format';
import type { Event } from '../types/api';

/** Nobody books a hundred seats by accident, and the picker stays usable. */
const MAX_PER_BOOKING = 20;

/**
 * Multiplies in whole pence, then converts back.
 *
 * `249.99 * 3` in floating point is 749.9699999999999; charging someone a running
 * total that does not match the server's figure would be alarming even by a
 * hundredth.
 */
function totalFor(ticketPrice: string, tickets: number): string {
  const unitPaise = Math.round(Number(ticketPrice) * 100);

  return ((unitPaise * tickets) / 100).toFixed(2);
}

export function BookTicketsModal({
  event,
  onClose,
  onBooked,
}: {
  /** The event being booked, or null when the dialog is closed. */
  event: Event | null;
  onClose: () => void;
  onBooked: () => void;
}) {
  const toast = useToast();
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState<ApiError>();
  const [submitting, setSubmitting] = useState(false);

  // Unmounted rather than rendered closed: there is no exit animation to wait for.
  // The caller keys this component on the event id, so opening a different event
  // remounts it and the ticket count and error start fresh — no reset effect needed.
  if (event === null) return null;

  const maximum = Math.min(event.seatsAvailable, MAX_PER_BOOKING);
  const total = totalFor(event.ticketPrice, tickets);

  async function book() {
    if (event === null) return;

    setError(undefined);
    setSubmitting(true);

    try {
      await bookingsApi.create(event.id, tickets);
      toast.success(
        `Booked ${tickets} ticket${tickets === 1 ? '' : 's'} for ${event.name}.`,
      );
      onBooked();
      onClose();
    } catch (caught) {
      // Shown inside the dialog, beside the choice that caused it — a toast would
      // vanish while the user is still looking at the form.
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={event.name}
      description={`${event.venue} · ${formatDateTime(event.startsAt)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => void book()} loading={submitting}>
            Confirm booking
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error !== undefined ? (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error.message}
          </p>
        ) : null}

        <div>
          <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            How many tickets?
          </span>

          <div className="mt-2 flex items-center gap-3">
            <StepButton
              label="One fewer ticket"
              onClick={() => setTickets((count) => Math.max(1, count - 1))}
              disabled={tickets <= 1}
            >
              −
            </StepButton>

            <input
              type="number"
              min={1}
              max={maximum}
              value={tickets}
              aria-label="Number of tickets"
              onChange={(changeEvent) => {
                const requested = Number(changeEvent.target.value);

                // Clamp rather than reject: typing 99 should land on the maximum,
                // not leave the field in a state the server will refuse.
                if (!Number.isFinite(requested)) return;
                setTickets(Math.min(Math.max(1, Math.trunc(requested)), maximum));
              }}
              className="w-20 rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-lg font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-950"
            />

            <StepButton
              label="One more ticket"
              onClick={() => setTickets((count) => Math.min(maximum, count + 1))}
              disabled={tickets >= maximum}
            >
              +
            </StepButton>

            <span className="text-sm text-slate-500 dark:text-slate-400">
              {event.seatsAvailable} available
              {maximum < event.seatsAvailable ? ` · ${MAX_PER_BOOKING} max per booking` : ''}
            </span>
          </div>
        </div>

        <dl className="rounded-lg bg-slate-50 px-4 py-3 text-sm dark:bg-slate-950/50">
          <div className="flex justify-between">
            <dt className="text-slate-600 dark:text-slate-400">
              {formatPrice(event.ticketPrice)} × {tickets}
            </dt>
            <dd className="font-semibold tabular-nums">{formatAmount(total)}</dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}

function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-10 place-items-center rounded-lg border border-slate-300 text-lg font-medium transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}
