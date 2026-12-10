import { randomUUID } from 'node:crypto';
import type { Booking, Event, Prisma, User } from '@prisma/client';

import { prisma } from '../../src/lib/prisma.js';

/**
 * Test data builders.
 *
 * Each factory produces a valid record with unique identifying fields, so a test only
 * has to state the part that matters to the rule it is checking. Everything else is a
 * sensible default that can be overridden.
 */

/** A date `days` from now — the readable way to place an event before or after "now". */
export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export async function createUser(overrides: Partial<Prisma.UserCreateInput> = {}): Promise<User> {
  return prisma.user.create({
    data: {
      email: `user-${randomUUID()}@example.com`,
      name: 'Test User',
      // Phase 2 replaces this with a real bcrypt hash once password handling exists.
      passwordHash: 'placeholder-hash',
      ...overrides,
    },
  });
}

export async function createAdmin(overrides: Partial<Prisma.UserCreateInput> = {}): Promise<User> {
  return createUser({ name: 'Test Admin', role: 'ADMIN', ...overrides });
}

export async function createEvent(
  overrides: Partial<Prisma.EventCreateInput> = {},
): Promise<Event> {
  const totalSeats = overrides.totalSeats ?? 100;

  return prisma.event.create({
    data: {
      code: `EVT-${randomUUID().slice(0, 8).toUpperCase()}`,
      name: 'Test Event',
      venue: 'Test Venue',
      category: 'CONCERT',
      startsAt: daysFromNow(30),
      ticketPrice: '50.00',
      totalSeats,
      // Defaults to a fresh event with nothing sold; override to simulate sales.
      seatsAvailable: overrides.seatsAvailable ?? totalSeats,
      ...overrides,
    },
  });
}

/**
 * Writes a booking directly.
 *
 * Deliberately bypasses the booking endpoint: a test about *cancelling* should be
 * able to set up a cancelled booking, or one made at a particular time, without
 * going through rules that would forbid exactly that.
 */
export async function createBooking(
  input: { userId: string; eventId: string } & Partial<Prisma.BookingUncheckedCreateInput>,
): Promise<Booking> {
  return prisma.booking.create({
    data: {
      tickets: 1,
      totalPrice: '50.00',
      ...input,
    },
  });
}
