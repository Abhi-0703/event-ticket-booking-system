import type { Event } from '@prisma/client';

import type { PrismaTransaction } from '../lib/prisma.js';
import { NotFoundError } from '../errors/app-error.js';

/**
 * Loads an event with its row locked for the rest of the transaction.
 *
 * Shared by booking and cancellation, which both read a seat count and then change
 * it. Taking the same lock means the two serialise against each other as well as
 * against themselves: a cancellation returning seats cannot interleave with a
 * booking taking them.
 *
 * `SELECT … FOR UPDATE` is raw SQL because Prisma's query API has no way to express
 * a row lock. It selects only the id — the lock is the point — and the typed row is
 * read back through Prisma inside the same transaction, which sees the latest
 * committed data now that the lock is held.
 *
 * An event that does not exist locks nothing and the read returns null, so a missing
 * event is a 404 rather than a hang.
 */
export async function lockEvent(tx: PrismaTransaction, eventId: string): Promise<Event> {
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;

  const event = await tx.event.findUnique({ where: { id: eventId } });

  if (event === null) {
    throw new NotFoundError('That event does not exist.', 'EVENT_NOT_FOUND');
  }

  return event;
}
