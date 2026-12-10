import { Prisma, type Booking, type Event, type PrismaClient } from '@prisma/client';

import { prisma } from '../lib/prisma.js';
import type { PrismaTransaction } from '../lib/prisma.js';
import { BadRequestError, NotFoundError } from '../errors/app-error.js';

/**
 * Booking tickets.
 *
 * The rules themselves are small; what makes this interesting is that checking a
 * seat count and then decrementing it is not safe unless the two happen together.
 * Everything here runs inside a transaction holding a lock on the event row.
 */
export class BookingService {
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Books `tickets` seats for `userId` on `eventId`.
   *
   * The whole operation is one transaction: the event row is locked first, so two
   * simultaneous bookings for the last seats queue up rather than both reading the
   * same count and both succeeding.
   *
   * Every guard runs before any write, so a rejected booking provably leaves
   * `seatsAvailable` untouched — which is exactly what the kata requires.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<Booking & { event: Event }> {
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
}

/**
 * Loads an event with its row locked for the rest of the transaction.
 *
 * `SELECT … FOR UPDATE` is issued as raw SQL because Prisma's query API has no way
 * to express a row lock. It selects only the id: the lock is the point, and the
 * typed row is then read back through Prisma within the same transaction, which
 * sees the latest committed data now that the lock is held.
 *
 * An event that does not exist locks nothing and the read returns null, so a missing
 * event is a 404 rather than a hang.
 */
async function lockEvent(tx: PrismaTransaction, eventId: string): Promise<Event> {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

  const event = await tx.event.findUnique({ where: { id: eventId } });

  if (event === null) {
    throw new NotFoundError('That event does not exist.', 'EVENT_NOT_FOUND');
  }

  return event;
}

/** An event whose date and time have passed cannot be booked. */
function assertEventHasNotStarted(event: Event): void {
  if (event.startsAt.getTime() <= Date.now()) {
    throw new BadRequestError(
      'This event has already started and can no longer be booked.',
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

export { lockEvent };
