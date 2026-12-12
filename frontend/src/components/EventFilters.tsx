import { useState } from 'react';

import { Button } from './ui/Button';
import { Input, Select } from './ui/Field';
import { CATEGORIES, categoryLabel, type Category } from '../types/api';
import { hasActiveFilters, hasAdvancedFilters, type Filters } from './event-filters';

/**
 * The search and filter bar.
 *
 * The name search is always visible, since it is what most people reach for. The
 * rest sit behind a disclosure so the dashboard opens uncluttered — but the panel
 * starts open when a filter is already set, which happens when someone follows a
 * shared link or refreshes the page.
 */
export function EventFilters({
  filters,
  onChange,
  onClear,
  resultCount,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  onClear: () => void;
  resultCount: number | undefined;
}) {
  const advancedInUse = hasAdvancedFilters(filters);

  const [expanded, setExpanded] = useState(advancedInUse);

  const set =
    (key: Exclude<keyof Filters, 'category'>) =>
    (value: string) =>
      onChange({ ...filters, [key]: value });

  return (
    <section
      aria-label="Search and filter events"
      className="border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Search events"
            type="search"
            value={filters.name}
            onChange={(changeEvent) => set('name')(changeEvent.target.value)}
            placeholder="Search by name…"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => setExpanded((open) => !open)}
            aria-expanded={expanded}
            aria-controls="advanced-filters"
          >
            Filters
            {advancedInUse ? (
              <span className="text-accent" aria-label="active">
                *
              </span>
            ) : null}
          </Button>

          {hasActiveFilters(filters) ? (
            <Button variant="ghost" onClick={onClear}>
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div
          id="advanced-filters"
          className="mt-6 grid gap-5 border-t border-hairline pt-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            label="Venue"
            value={filters.venue}
            onChange={(changeEvent) => set('venue')(changeEvent.target.value)}
            placeholder="Any venue"
          />

          <Select
            label="Category"
            value={filters.category}
            onChange={(changeEvent) =>
              // The options are generated from CATEGORIES, so the value is always
              // one of them or the blank "any".
              onChange({ ...filters, category: changeEvent.target.value as Category | '' })
            }
          >
            <option value="">Any category</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="From"
              type="date"
              value={filters.from}
              onChange={(changeEvent) => set('from')(changeEvent.target.value)}
            />
            <Input
              label="To"
              type="date"
              value={filters.to}
              onChange={(changeEvent) => set('to')(changeEvent.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-1">
            <Input
              label="Min price"
              type="number"
              min={0}
              step="0.01"
              value={filters.minPrice}
              onChange={(changeEvent) => set('minPrice')(changeEvent.target.value)}
              placeholder="0"
            />
            <Input
              label="Max price"
              type="number"
              min={0}
              step="0.01"
              value={filters.maxPrice}
              onChange={(changeEvent) => set('maxPrice')(changeEvent.target.value)}
              placeholder="Any"
            />
          </div>
        </div>
      ) : null}

      {/* Announced politely, so a screen-reader user learns the result count
          changed without the focus being yanked out of the input they are typing in. */}
      <p aria-live="polite" className="sr-only">
        {resultCount === undefined
          ? 'Searching'
          : `${resultCount} event${resultCount === 1 ? '' : 's'} found`}
      </p>
    </section>
  );
}
