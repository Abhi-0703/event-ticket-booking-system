import type { Event, Prisma, PrismaClient } from '@prisma/client';

import { prisma } from '../lib/prisma.js';
import { isUniqueConstraintViolation } from '../lib/prisma-errors.js';
import { ConflictError, NotFoundError } from '../errors/app-error.js';
import { buildEventFilter } from './event-filter.js';
import type { CreateEventInput, SearchEventsQuery, UpdateEventInput } from '../schemas/event.js';

/**
 * The event catalogue.
 *
 * Knows nothing about Express: validated input in, plain data or an AppError out.
 */
export class EventService {
  constructor(private readonly db: PrismaClient = prisma) {}

  async create(input: CreateEventInput): Promise<Event> {
    await this.assertCodeIsFree(input.code);

    try {
      return await this.db.event.create({
        data: {
          code: input.code,
          name: input.name,
          venue: input.venue,
          category: input.category,
          startsAt: input.startsAt,
          ticketPrice: input.ticketPrice.toFixed(2),
          totalSeats: input.totalSeats,
          // A new event has sold nothing yet.
          seatsAvailable: input.totalSeats,
        },
      });
    } catch (error) {
      throw this.asCodeConflict(error, input.code);
    }
  }

  /**
   * Events that have not started yet, soonest first.
   *
   * "Upcoming" is measured against the moment of the request, so an event drops off
   * the list the instant it begins — the same boundary the booking rules use.
   */
  async listUpcoming(): Promise<Event[]> {
    return this.search({ includePast: false });
  }

  /**
   * The same catalogue, narrowed by any combination of filters.
   *
   * Listing is this with nothing supplied, so the two can never disagree about what
   * counts as an upcoming event.
   */
  async search(query: SearchEventsQuery): Promise<Event[]> {
    return this.db.event.findMany({
      where: buildEventFilter(query),
      orderBy: { startsAt: 'asc' },
    });
  }

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await this.findOrThrow(id);

    // An event keeping its own code is not a conflict with itself.
    if (input.code !== undefined && input.code !== existing.code) {
      await this.assertCodeIsFree(input.code);
    }

    const data: Prisma.EventUpdateInput = {
      ...(input.code !== undefined && { code: input.code }),
      ...(input.name !== undefined && { name: input.name }),
      ...(input.venue !== undefined && { venue: input.venue }),
      ...(input.category !== undefined && { category: input.category }),
      ...(input.startsAt !== undefined && { startsAt: input.startsAt }),
      ...(input.ticketPrice !== undefined && { ticketPrice: input.ticketPrice.toFixed(2) }),
    };

    try {
      return await this.db.event.update({ where: { id }, data });
    } catch (error) {
      throw this.asCodeConflict(error, input.code ?? existing.code);
    }
  }

  /**
   * Deletes an event, unless people hold confirmed bookings for it.
   *
   * The foreign key cascades, so deleting would silently destroy those booking
   * records. An administrator who really means it can cancel the bookings first —
   * that way the customers' history survives and they are not left wondering where
   * their tickets went.
   */
  async delete(id: string): Promise<void> {
    await this.findOrThrow(id);

    const confirmedBookings = await this.db.booking.count({
      where: { eventId: id, status: 'CONFIRMED' },
    });

    if (confirmedBookings > 0) {
      throw new ConflictError(
        'This event has confirmed bookings. Cancel them before deleting it.',
        'EVENT_HAS_BOOKINGS',
      );
    }

    await this.db.event.delete({ where: { id } });
  }

  /**
   * Increases an event's capacity.
   *
   * Both counts rise together: `totalSeats` because the venue now holds more, and
   * `seatsAvailable` because the new seats are unsold. No lock is needed — the
   * increments become `SET x = x + n` in SQL, which is atomic, and unlike booking
   * there is no prior read whose result could go stale.
   */
  async addSeats(id: string, seats: number): Promise<Event> {
    await this.findOrThrow(id);

    return this.db.event.update({
      where: { id },
      data: {
        totalSeats: { increment: seats },
        seatsAvailable: { increment: seats },
      },
    });
  }

  async findOrThrow(id: string): Promise<Event> {
    const event = await this.db.event.findUnique({ where: { id } });

    if (event === null) {
      throw new NotFoundError('That event does not exist.', 'EVENT_NOT_FOUND');
    }

    return event;
  }

  /** Checked before writing so a duplicate gets a clear message, not a raw constraint error. */
  private async assertCodeIsFree(code: string): Promise<void> {
    const existing = await this.db.event.findUnique({ where: { code } });

    if (existing !== null) {
      throw eventCodeTaken(code);
    }
  }

  /**
   * The check above and the write are not atomic, so two simultaneous requests can
   * both pass it. The unique index rejects the loser, and it deserves the same
   * message as any other duplicate.
   */
  private asCodeConflict(error: unknown, code: string): unknown {
    return isUniqueConstraintViolation(error, 'code') ? eventCodeTaken(code) : error;
  }
}

function eventCodeTaken(code: string): ConflictError {
  return new ConflictError(`An event with code ${code} already exists.`, 'EVENT_CODE_TAKEN');
}
