import type { Booking, BookingStatus, Event } from '@prisma/client';

import { toPublicEvent, type PublicEvent } from './event.js';

/** A booking as the API exposes one. */
export interface PublicBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  /** Fixed two decimal places, for the same reason as `PublicEvent.ticketPrice`. */
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  /** Included when the event was loaded alongside the booking. */
  event?: PublicEvent;
}

export function toPublicBooking(booking: Booking & { event?: Event }): PublicBooking {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    ...(booking.event !== undefined && { event: toPublicEvent(booking.event) }),
  };
}
