import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { eventsApi } from '../api/events';
import { useAsync } from '../hooks/useAsync';
import { useDebounced } from '../hooks/useDebounced';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import {
  EMPTY_FILTERS,
  filtersFromUrl,
  filtersToUrl,
  hasActiveFilters,
  type Filters,
} from '../components/event-filters';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * Filters live in component state and are mirrored *into* the URL, rather than
   * being read back out of it on every render. Typing stays responsive, and because
   * the URL is replaced rather than pushed, the back button still leaves the page
   * instead of walking back through every keystroke.
   *
   * The URL is read once, on mount, which is what makes a shared or refreshed link
   * open the view it describes.
   */
  const [filters, setFilters] = useState<Filters>(() => filtersFromUrl(searchParams));

  // Debounced so typing issues one request when the user pauses, not one per key.
  const settled = useDebounced(filters, 300);

  useEffect(() => {
    setSearchParams(filtersToUrl(settled), { replace: true });
  }, [settled, setSearchParams]);

  const load = useCallback(() => eventsApi.search(settled), [settled]);
  const { data: events, loading, error, reload } = useAsync(load);

  const isFiltered = useMemo(() => hasActiveFilters(settled), [settled]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Upcoming events</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Browse what’s on and book your seats.
        </p>
      </header>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(EMPTY_FILTERS)}
        resultCount={loading ? undefined : events?.length}
      />

      {error !== undefined ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : loading && events === undefined ? (
        // Skeletons only on the first load. Once there is content, re-filtering
        // dims it instead of replacing it, so the page does not jump about.
        <EventGrid>
          {Array.from({ length: 6 }, (_, index) => (
            <SkeletonCard key={index} />
          ))}
        </EventGrid>
      ) : events !== undefined && events.length === 0 ? (
        isFiltered ? (
          <EmptyState
            title="No events match those filters"
            description="Try widening the date or price range, or clearing a filter."
            action={
              <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Nothing on just yet"
            description="There are no upcoming events. Please check back soon."
          />
        )
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <EventGrid>
            {events?.map((event) => <EventCard key={event.id} event={event} />)}
          </EventGrid>
        </div>
      )}
    </div>
  );
}

function EventGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  );
}
