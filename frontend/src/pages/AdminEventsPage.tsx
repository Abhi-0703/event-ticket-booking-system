import { useCallback, useState } from 'react';

import { eventsApi } from '../api/events';
import { useAsync } from '../hooks/useAsync';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';
import { AddSeatsModal } from '../components/admin/AddSeatsModal';
import { DeleteEventModal } from '../components/admin/DeleteEventModal';
import { EventFormModal } from '../components/admin/EventFormModal';
import { formatAmount, formatDateTime, hasStarted } from '../lib/format';
import { categoryLabel, type Event } from '../types/api';

/** Which dialog is open, and for which event. */
type Dialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'edit'; event: Event }
  | { kind: 'seats'; event: Event }
  | { kind: 'delete'; event: Event };

export function AdminEventsPage() {
  // includePast, because this screen manages the whole catalogue — an event that
  // has finished still has bookings attached and may still need correcting.
  const load = useCallback(() => eventsApi.search({ includePast: 'true' }), []);
  const { data: events, loading, error, reload } = useAsync(load);

  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  const close = () => setDialog({ kind: 'none' });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Manage events</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            The whole catalogue, including events that have already finished.
          </p>
        </div>

        <Button onClick={() => setDialog({ kind: 'create' })}>New event</Button>
      </header>

      {error !== undefined ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && events === undefined ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : events !== undefined && events.length === 0 ? (
        <EmptyState
          title="No events yet"
          description="Create the first one and it will appear here."
          action={<Button onClick={() => setDialog({ kind: 'create' })}>New event</Button>}
        />
      ) : (
        <>
          {/* A table on wide screens, where the columns line up and comparison is
              easy; stacked cards on narrow ones, where a table would need
              horizontal scrolling to read a single row. */}
          <div className="hidden overflow-hidden rounded-card border border-slate-200 bg-white shadow-card lg:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <Th>Event</Th>
                  <Th>Starts</Th>
                  <Th>Price</Th>
                  <Th>Seats</Th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {events?.map((event) => (
                  <tr key={event.id} className={hasStarted(event.startsAt) ? 'opacity-60' : ''}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{event.name}</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-400">{event.code}</span>
                        <Badge tone="brand">{categoryLabel(event.category)}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatDateTime(event.startsAt)}
                      {hasStarted(event.startsAt) ? (
                        <span className="ml-2 text-xs text-slate-400">finished</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatAmount(event.ticketPrice)}</td>
                    <td className="px-4 py-3">
                      <SeatsCell event={event} />
                    </td>
                    <td className="px-4 py-3">
                      <RowActions event={event} onPick={setDialog} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-4 lg:hidden">
            {events?.map((event) => (
              <li
                key={event.id}
                className={`rounded-card border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 ${
                  hasStarted(event.startsAt) ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{event.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400">{event.code}</p>
                  </div>
                  <Badge tone="brand">{categoryLabel(event.category)}</Badge>
                </div>

                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  {formatDateTime(event.startsAt)} · {formatAmount(event.ticketPrice)}
                </p>

                {/* flex-wrap, because three actions plus the seat count do not fit
                    on one line at 375px — they drop to their own row instead of
                    being clipped. */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-y-2">
                  <SeatsCell event={event} />
                  <RowActions event={event} onPick={setDialog} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <EventFormModal
        // Keyed so switching rows remounts the form with that event's values,
        // rather than copying props into state with an effect.
        key={dialog.kind === 'edit' ? dialog.event.id : 'create'}
        event={dialog.kind === 'edit' ? dialog.event : null}
        open={dialog.kind === 'edit' || dialog.kind === 'create'}
        onClose={close}
        onSaved={reload}
      />

      <AddSeatsModal
        key={dialog.kind === 'seats' ? `seats-${dialog.event.id}` : 'seats'}
        event={dialog.kind === 'seats' ? dialog.event : null}
        onClose={close}
        onAdded={reload}
      />

      <DeleteEventModal
        event={dialog.kind === 'delete' ? dialog.event : null}
        onClose={close}
        onDeleted={reload}
      />
    </div>
  );
}

function Th({ children }: { children: string }) {
  return <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400">{children}</th>;
}

function SeatsCell({ event }: { event: Event }) {
  const sold = event.totalSeats - event.seatsAvailable;

  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <span className="tabular-nums">
        {event.seatsAvailable} / {event.totalSeats}
      </span>
      {event.seatsAvailable === 0 ? (
        <Badge tone="danger">Sold out</Badge>
      ) : sold > 0 ? (
        <span className="text-xs text-slate-400">{sold} sold</span>
      ) : null}
    </div>
  );
}

function RowActions({
  event,
  onPick,
}: {
  event: Event;
  onPick: (dialog: Dialog) => void;
}) {
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="whitespace-nowrap"
        onClick={() => onPick({ kind: 'edit', event })}
      >
        Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="whitespace-nowrap"
        onClick={() => onPick({ kind: 'seats', event })}
      >
        Add seats
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="whitespace-nowrap text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950"
        onClick={() => onPick({ kind: 'delete', event })}
      >
        Delete
      </Button>
    </div>
  );
}
