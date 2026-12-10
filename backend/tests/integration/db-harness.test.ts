import { beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/db.js';
import { createAdmin, createEvent, createUser } from '../helpers/factories.js';

/**
 * Proves the foundations every later phase leans on: tests can write to a real
 * database, and no test inherits another's rows.
 */

beforeEach(resetDb);

describe('test isolation', () => {
  it('persists rows written during a test', async () => {
    await createUser();

    expect(await prisma.user.count()).toBe(1);
  });

  it('hands the next test an empty database', async () => {
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
    expect(await prisma.booking.count()).toBe(0);
  });
});

describe('factories', () => {
  it('creates users who are not administrators by default', async () => {
    const user = await createUser();

    expect(user.role).toBe('USER');
  });

  it('creates administrators on request', async () => {
    const admin = await createAdmin();

    expect(admin.role).toBe('ADMIN');
  });

  it('gives each user a distinct email so tests never collide', async () => {
    const [first, second] = await Promise.all([createUser(), createUser()]);

    expect(first.email).not.toBe(second.email);
  });

  it('creates upcoming events with every seat available', async () => {
    const event = await createEvent({ totalSeats: 120 });

    expect(event.startsAt.getTime()).toBeGreaterThan(Date.now());
    expect(event.seatsAvailable).toBe(120);
    expect(event.totalSeats).toBe(120);
  });

  it('accepts overrides for any field', async () => {
    const event = await createEvent({ name: 'Jazz Night', venue: 'Blue Note', category: 'THEATRE' });

    expect(event.name).toBe('Jazz Night');
    expect(event.venue).toBe('Blue Note');
    expect(event.category).toBe('THEATRE');
  });
});

describe('schema guarantees', () => {
  it('refuses two events sharing an event code', async () => {
    await createEvent({ code: 'CONF-2026' });

    await expect(createEvent({ code: 'CONF-2026' })).rejects.toThrow();
  });

  it('refuses two users sharing an email', async () => {
    await createUser({ email: 'taken@example.com' });

    await expect(createUser({ email: 'taken@example.com' })).rejects.toThrow();
  });

  it('stores ticket prices without floating-point drift', async () => {
    const event = await createEvent({ ticketPrice: '19.99' });

    const reloaded = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });

    expect(reloaded.ticketPrice.toString()).toBe('19.99');
  });
});
