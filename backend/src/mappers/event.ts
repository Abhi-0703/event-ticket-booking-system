import type { Category, Event } from '@prisma/client';

/** An event as the API exposes one. */
export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  /**
   * A string, not a number: `"149.50"` survives JSON exactly, where a float can
   * drift. Clients parse it when they need arithmetic; the server does the
   * arithmetic that matters (booking totals) itself.
   */
  ticketPrice: string;
  totalSeats: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export function toPublicEvent(event: Event): PublicEvent {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    totalSeats: event.totalSeats,
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}
