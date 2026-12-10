import type { Category } from '../types/api';

/**
 * The filter form's state.
 *
 * Every field is a string, including the numeric and date ones, because that is what
 * an `<input>` holds. The API client drops the blank ones, so "" means "not
 * filtering by this" rather than "match the empty value".
 *
 * Kept apart from the component so each file exports one kind of thing, which is
 * what keeps React Fast Refresh working.
 */
export type Filters = {
  name: string;
  venue: string;
  category: Category | '';
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
};

export const EMPTY_FILTERS: Filters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

/** True when anything is actually narrowing the list. */
export function hasActiveFilters(filters: Filters): boolean {
  return Object.values(filters).some((value) => value !== '');
}

/** True when a filter beyond the always-visible name search is set. */
export function hasAdvancedFilters(filters: Filters): boolean {
  return hasActiveFilters({ ...filters, name: '' });
}

/** Reads the filters out of a URL, so a shared link opens the same view. */
export function filtersFromUrl(params: URLSearchParams): Filters {
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: (params.get('category') ?? '') as Category | '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  };
}

/** Mirrors the filters into a query string, leaving out the blanks. */
export function filtersToUrl(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== '') params.set(key, value);
  }

  return params;
}
