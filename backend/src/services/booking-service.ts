import { Prisma, type Booking, type Event, type PrismaClient } from '@prisma/client';

import { prisma } from '../lib/prisma.js';
import type { PrismaTransaction } from '../lib/prisma.js';
import { lockEvent } from './event-lock.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/app-error.js';

/** A booking with its event loaded, which is what every endpoint here returns. */
export type BookingWithEvent = Booking & { event: Event };

/**
 * Booking, listing and cancellation.
 *
 * The rules themselves are small; what makes this interesting is that reading a seat
 * count and then changing it is not safe unless the two happen together. Booking and
 * cancellation both run inside a transaction holding a lock on the event row, so
 * they serialise against each other as well as against themselves.
 */
export class BookingService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Books `tickets` seats for `userId` on `eventId`.
   *
   * Every guard runs before any write, so a rejected booking provably leaves
   * `seatsAvailable` untouched — which is exactly what the kata requires.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingWithEvent> {
    return this.db.$transaction(async (tx) => {
      const event = await lockEvent(tx, eventId);

      assertEventHasNotStarted(event);
      assertSeatsAreAvailable(event, tickets);

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } },
      });

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          // The price as it stands now. Stored on the booking so a later reprice
          // of the event cannot rewrite what somebody already paid.
          totalPrice: new Prisma.Decimal(event.ticketPrice).mul(tickets),
        },
        include: { event: true },
      });
    });
  }

  /**
   * One person's bookings, newest first, with each event embedded so the page can be
   * rendered without a request per row.
   *
   * Cancelled bookings are included: this is a history, not a list of live tickets.
   */
  async listForUser(userId: string): Promise<BookingWithEvent[]> {
    return this.db.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  /**
   * Cancels a booking and returns its tickets to the event.
   *
   * Ownership is checked against the caller, not a role: an administrator cannot
   * cancel somebody else's booking, because the kata says only the person who made
   * it may.
   */
  async cancel(userId: string, bookingId: string): Promise<BookingWithEvent> {
    return this.db.$transaction(async (tx) => {
      // An unlocked read, only to learn which event to lock. Ownership is safe to
      // check from it because a booking never changes hands.
      const booking = await findBookingOrThrow(tx, bookingId);

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings.');
      }

      const event = await lockEvent(tx, booking.eventId);

      // Re-read now that the lock is held. Two simultaneous cancellations of the
      // same booking queue on the event row, and the second sees CANCELLED here —
      // which is what stops the tickets being returned twice.
      const current = await findBookingOrThrow(tx, bookingId);

      assertBookingIsNotAlreadyCancelled(current);
      assertEventHasNotStarted(event, 'cancelled');

      await tx.event.update({
        where: { id: event.id },
        data: { seatsAvailable: { increment: current.tickets } },
      });

      // A status change, never a delete: bookings are an audit trail.
      return tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
        include: { event: true },
      });
    });
  }
}

async function findBookingOrThrow(tx: PrismaTransaction, bookingId: string): Promise<Booking> {
  const booking = await tx.booking.findUnique({ where: { id: bookingId } });

  if (booking === null) {
    throw new NotFoundError('That booking does not exist.', 'BOOKING_NOT_FOUND');
  }

  return booking;
}

/** An event whose date and time have passed can be neither booked nor cancelled. */
function assertEventHasNotStarted(event: Event, action: 'booked' | 'cancelled' = 'booked'): void {
  if (event.startsAt.getTime() <= Date.now()) {
    throw new BadRequestError(
      `This event has already started and can no longer be ${action}.`,
      'EVENT_ALREADY_STARTED',
    );
  }
}

/** The number of tickets must not exceed the seats available. */
function assertSeatsAreAvailable(event: Event, tickets: number): void {
  if (event.seatsAvailable === 0) {
    throw new BadRequestError('This event is sold out.', 'NOT_ENOUGH_SEATS');
  }

  if (tickets > event.seatsAvailable) {
    throw new BadRequestError(
      `Only ${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} remain.`,
      'NOT_ENOUGH_SEATS',
    );
  }
}

/** Cancelling twice would return the same tickets to the event twice. */
function assertBookingIsNotAlreadyCancelled(booking: Booking): void {
  if (booking.status === 'CANCELLED') {
    throw new ConflictError('This booking has already been cancelled.', 'BOOKING_ALREADY_CANCELLED');
  }
}
