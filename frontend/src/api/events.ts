import { request } from './client';
import type { Category, Event } from '../types/api';

/**
 * Filters for the search endpoint. Blank values are dropped by the client.
 *
 * A type alias rather than an interface, so it carries an implicit index signature
 * and can be passed straight to the client's `query` parameter.
 */
export type EventSearchParams = {
  name?: string;
  venue?: string;
  category?: Category | '';
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  /** 'true' also returns events that have already finished — the admin view. */
  includePast?: 'true' | 'false';
};

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: Category;
  /** ISO 8601, as produced by `new Date(...).toISOString()`. */
  startsAt: string;
  ticketPrice: number;
  totalSeats: number;
}

export const eventsApi = {
  list(): Promise<Event[]> {
    return request('/api/events');
  },

  search(params: EventSearchParams): Promise<Event[]> {
    return request('/api/events/search', { query: params });
  },

  create(input: EventInput): Promise<Event> {
    return request('/api/events', { method: 'POST', body: input });
  },

  /** Partial update. Seat counts are not editable here — use `addSeats`. */
  update(id: string, input: Partial<Omit<EventInput, 'totalSeats'>>): Promise<Event> {
    return request(`/api/events/${id}`, { method: 'PUT', body: input });
  },

  remove(id: string): Promise<void> {
    return request(`/api/events/${id}`, { method: 'DELETE' });
  },

  addSeats(id: string, seats: number): Promise<Event> {
    return request(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } });
  },
};
