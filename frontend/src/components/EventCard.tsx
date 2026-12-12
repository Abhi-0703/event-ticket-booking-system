import type { ReactNode } from 'react';

import { Badge } from './ui/Badge';
import { formatDateTime, formatPrice, relativeToNow } from '../lib/format';
import { categoryLabel, type Event } from '../types/api';

/**
 * One event in the dashboard grid.
 *
 * Presentational: it takes an event and an optional action, and owns no data of its
 * own. The action slot holds the Book button.
 */
export function EventCard({ event, action }: { event: Event; action?: ReactNode }) {
  return (
    <article className="flex flex-col border border-line bg-surface transition hover:bg-raised">
      <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-3">
        <Badge tone="brand">{categoryLabel(event.category)}</Badge>
        <span className="font-mono text-[0.6875rem] tracking-[0.08em] text-faint">
          {event.code}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-5 py-5">
        <h3 className="font-display text-xl leading-snug font-medium">{event.name}</h3>

        <dl className="mt-4 space-y-2 text-sm text-muted">
          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Venue</dt>
            <span aria-hidden="true" className="font-mono text-xs text-faint">
              ◆
            </span>
            <dd>{event.venue}</dd>
          </div>

          <div className="flex items-start gap-2.5">
            <dt className="sr-only">Starts</dt>
            <span aria-hidden="true" className="font-mono text-xs text-faint">
              ▸
            </span>
            <dd>
              {formatDateTime(event.startsAt)}
              <span className="ml-1.5 text-faint">({relativeToNow(event.startsAt)})</span>
            </dd>
          </div>
        </dl>

        {/* mt-auto keeps the price row on the baseline, so cards of differing title
            lengths still line up across the grid. */}
        <div className="mt-auto flex items-end justify-between gap-3 pt-6">
          <div>
            <p className="font-display text-2xl font-medium">{formatPrice(event.ticketPrice)}</p>
            <p className="label-mono mt-1 text-faint">per ticket</p>
          </div>

          <SeatsRemaining event={event} />
        </div>
      </div>

      {action !== undefined ? (
        <div className="border-t border-hairline px-5 py-4">{action}</div>
      ) : null}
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
      {event.seatsAvailable} / {event.totalSeats} left
    </Badge>
  );
}
