import type { ReactNode } from 'react';

import { Badge } from './ui/Badge';
import { formatDateTime, formatPrice, relativeToNow } from '../lib/format';
import { categoryLabel, type Event } from '../types/api';

/**
 * One event in the dashboard grid.
 *
 * Presentational: it takes an event and an optional action, and owns no data of its
 * own. The action slot is where the Book button lands in Phase 10.
 */
export function EventCard({ event, action }: { event: Event; action?: ReactNode }) {
  return (
    <article className="flex flex-col rounded-card border border-slate-200 bg-white p-5 shadow-card transition hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <Badge tone="brand">{categoryLabel(event.category)}</Badge>
        <span className="font-mono text-xs text-slate-400 dark:text-slate-500">{event.code}</span>
      </div>

      <h3 className="mt-3 text-lg leading-snug font-semibold text-slate-900 dark:text-slate-100">
        {event.name}
      </h3>

      <dl className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
        <div className="flex items-start gap-2">
          <dt className="sr-only">Venue</dt>
          <PinIcon />
          <dd>{event.venue}</dd>
        </div>

        <div className="flex items-start gap-2">
          <dt className="sr-only">Starts</dt>
          <CalendarIcon />
          <dd>
            {formatDateTime(event.startsAt)}
            <span className="ml-1.5 text-slate-400 dark:text-slate-500">
              ({relativeToNow(event.startsAt)})
            </span>
          </dd>
        </div>
      </dl>

      {/* mt-auto keeps the price row on the baseline, so cards of differing title
          lengths still line up across the grid. */}
      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {formatPrice(event.ticketPrice)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">per ticket</p>
        </div>

        <SeatsRemaining event={event} />
      </div>

      {action !== undefined ? <div className="mt-4">{action}</div> : null}
    </article>
  );
}

/**
 * How many seats are left, coloured by how worrying that is: sold out in red,
 * nearly gone in amber, plenty in grey.
 */
export function SeatsRemaining({ event }: { event: Event }) {
  if (event.seatsAvailable === 0) {
    return <Badge tone="danger">Sold out</Badge>;
  }

  const scarce = event.seatsAvailable <= 10;

  return (
    <Badge tone={scarce ? 'warning' : 'neutral'}>
      {event.seatsAvailable} of {event.totalSeats} left
    </Badge>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
