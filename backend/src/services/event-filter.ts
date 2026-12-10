import type { Prisma } from '@prisma/client';

import type { SearchEventsQuery } from '../schemas/event.js';

/**
 * Builds the `where` clause for an event search.
 *
 * One function for every filter, so listing and searching cannot drift apart:
 * `GET /api/events` is simply this with no filters supplied. Each filter is
 * independent and they compose by conjunction — supplying more can only narrow the
 * result, never widen it.
 *
 * `startsAt > now` is applied unconditionally. This is a catalogue of events people
 * can still book, so a date range narrows the upcoming events rather than opening up
 * the past.
 *
 * @param now injectable so a test can reason about the boundary without waiting.
 */
export function buildUpcomingEventFilter(
  query: SearchEventsQuery = {},
  now: Date = new Date(),
): Prisma.EventWhereInput {
  const startsAt: Prisma.DateTimeFilter = { gt: now };

  if (query.from !== undefined) startsAt.gte = query.from;
  if (query.to !== undefined) startsAt.lte = query.to;

  const where: Prisma.EventWhereInput = { startsAt };

  // Partial, case-insensitive: searching "jazz" should find "Summer Jazz Festival".
  if (query.name !== undefined) {
    where.name = { contains: query.name, mode: 'insensitive' };
  }

  if (query.venue !== undefined) {
    where.venue = { contains: query.venue, mode: 'insensitive' };
  }

  // A category is a fixed set, so it matches exactly rather than partially.
  if (query.category !== undefined) {
    where.category = query.category;
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.ticketPrice = {
      // Both bounds inclusive: asking for events at £50 should return one priced £50.
      ...(query.minPrice !== undefined && { gte: query.minPrice }),
      ...(query.maxPrice !== undefined && { lte: query.maxPrice }),
    };
  }

  return where;
}
