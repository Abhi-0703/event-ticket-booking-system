import { beforeEach, describe, expect, it } from 'vitest';
import type { Event, User } from '@prisma/client';

import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/db.js';
import { api, authHeaderFor } from '../helpers/api.js';
import { createAdmin, createEvent, createUser, daysFromNow } from '../helpers/factories.js';

beforeEach(resetDb);

let user: User;
let event: Event;

beforeEach(async () => {
  user = await createUser();
  event = await createEvent({ ticketPrice: '50.00', totalSeats: 100, seatsAvailable: 100 });
});

function book(body: unknown, as: User = user, eventId: string = event.id) {
  return api()
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', authHeaderFor(as))
    .send(body as object);
}

async function seatsAvailable(id: string = event.id): Promise<number> {
  const reloaded = await prisma.event.findUniqueOrThrow({ where: { id } });

  return reloaded.seatsAvailable;
}

describe('POST /api/events/:id/book', () => {
  it('books the requested tickets', async () => {
    const response = await book({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ tickets: 2, status: 'CONFIRMED' });
  });

  it('reduces the seats available by the number booked', async () => {
    await book({ tickets: 3 });

    expect(await seatsAvailable()).toBe(97);
  });

  it('records who booked what, when, and for how much', async () => {
    const response = await book({ tickets: 2 });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.id } });

    expect(stored.userId).toBe(user.id);
    expect(stored.eventId).toBe(event.id);
    expect(stored.tickets).toBe(2);
    expect(stored.totalPrice.toFixed(2)).toBe('100.00');
    expect(stored.status).toBe('CONFIRMED');
    expect(stored.bookedAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(stored.cancelledAt).toBeNull();
  });

  it('charges the ticket price times the number of tickets', async () => {
    const response = await book({ tickets: 3 });

    expect(response.body.totalPrice).toBe('150.00');
  });

  it('keeps the price it was booked at when the event is repriced later', async () => {
    const response = await book({ tickets: 2 });

    await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await createAdmin()))
      .send({ ticketPrice: 75 });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.id } });
    expect(stored.totalPrice.toFixed(2)).toBe('100.00');
  });

  it('lets one person hold several separate bookings', async () => {
    await book({ tickets: 2 });
    await book({ tickets: 3 });

    expect(await prisma.booking.count({ where: { userId: user.id } })).toBe(2);
    expect(await seatsAvailable()).toBe(95);
  });

  it('allows booking every remaining seat', async () => {
    const soldOut = await createEvent({ totalSeats: 4, seatsAvailable: 4 });

    const response = await book({ tickets: 4 }, user, soldOut.id);

    expect(response.status).toBe(201);
    expect(await seatsAvailable(soldOut.id)).toBe(0);
  });

  describe('the ticket count must be a whole number of at least one', () => {
    const invalid: [description: string, tickets: unknown][] = [
      ['zero tickets', 0],
      ['a negative number', -3],
      ['a fractional number', 2.5],
      ['a numeric string', '2'],
      ['a non-numeric string', 'two'],
      ['null', null],
      ['a missing ticket count', undefined],
    ];

    it.each(invalid)('refuses %s and leaves the seats alone', async (_description, tickets) => {
      const response = await book(tickets === undefined ? {} : { tickets });

      expect(response.status).toBe(400);
      expect(await seatsAvailable()).toBe(100);
      expect(await prisma.booking.count()).toBe(0);
    });
  });

  describe('the ticket count must not exceed the seats available', () => {
    it('refuses more tickets than remain and leaves the seats alone', async () => {
      const nearlyFull = await createEvent({ totalSeats: 10, seatsAvailable: 3 });

      const response = await book({ tickets: 4 }, user, nearlyFull.id);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('NOT_ENOUGH_SEATS');
      expect(await seatsAvailable(nearlyFull.id)).toBe(3);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('refuses any booking once an event is sold out', async () => {
      const soldOut = await createEvent({ totalSeats: 10, seatsAvailable: 0 });

      const response = await book({ tickets: 1 }, user, soldOut.id);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('NOT_ENOUGH_SEATS');
    });
  });

  describe('an event that has already started cannot be booked', () => {
    it('refuses a past event and leaves the seats alone', async () => {
      const finished = await createEvent({ startsAt: daysFromNow(-1), seatsAvailable: 50 });

      const response = await book({ tickets: 1 }, user, finished.id);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
      expect(await seatsAvailable(finished.id)).toBe(50);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('refuses an event that started one second ago', async () => {
      const justStarted = await createEvent({ startsAt: new Date(Date.now() - 1000) });

      const response = await book({ tickets: 1 }, user, justStarted.id);

      expect(response.status).toBe(400);
    });
  });

  describe('permissions and missing events', () => {
    it('refuses an anonymous request', async () => {
      const response = await api().post(`/api/events/${event.id}/book`).send({ tickets: 1 });

      expect(response.status).toBe(401);
      expect(await seatsAvailable()).toBe(100);
    });

    it('answers 404 for an event that does not exist', async () => {
      const response = await book({ tickets: 1 }, user, '11111111-1111-1111-1111-111111111111');

      expect(response.status).toBe(404);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('lets an administrator book like anyone else', async () => {
      const response = await book({ tickets: 1 }, await createAdmin());

      expect(response.status).toBe(201);
    });
  });

  describe('concurrency', () => {
    it('never sells more seats than exist', async () => {
      const scarce = await createEvent({ totalSeats: 5, seatsAvailable: 5 });
      const contenders = await Promise.all(Array.from({ length: 12 }, () => createUser()));

      const responses = await Promise.all(
        contenders.map((contender) => book({ tickets: 1 }, contender, scarce.id)),
      );

      const booked = responses.filter((response) => response.status === 201);
      const refused = responses.filter((response) => response.status === 400);

      expect(booked).toHaveLength(5);
      expect(refused).toHaveLength(7);
      expect(await seatsAvailable(scarce.id)).toBe(0);
      expect(await prisma.booking.count({ where: { eventId: scarce.id } })).toBe(5);
    });

    it('keeps the seat count consistent with the tickets actually sold', async () => {
      const scarce = await createEvent({ totalSeats: 20, seatsAvailable: 20 });
      const contenders = await Promise.all(Array.from({ length: 12 }, () => createUser()));

      const responses = await Promise.all(
        contenders.map((contender) => book({ tickets: 3 }, contender, scarce.id)),
      );

      const ticketsSold = responses
        .filter((response) => response.status === 201)
        .reduce((total, response) => total + response.body.tickets, 0);

      expect(ticketsSold).toBeLessThanOrEqual(20);
      expect(await seatsAvailable(scarce.id)).toBe(20 - ticketsSold);
    });
  });
});

describe('POST /api/events/:id/add-seats', () => {
  function addSeats(body: unknown, as: User, eventId: string = event.id) {
    return api()
      .post(`/api/events/${eventId}/add-seats`)
      .set('Authorization', authHeaderFor(as))
      .send(body as object);
  }

  it('lets an administrator add seats', async () => {
    const response = await addSeats({ seats: 50 }, await createAdmin());

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(150);
  });

  it('raises the total capacity as well as the seats available', async () => {
    const partlySold = await createEvent({ totalSeats: 100, seatsAvailable: 20 });

    const response = await addSeats({ seats: 30 }, await createAdmin(), partlySold.id);

    expect(response.body.totalSeats).toBe(130);
    expect(response.body.seatsAvailable).toBe(50);
  });

  it('reopens a sold-out event', async () => {
    const soldOut = await createEvent({ totalSeats: 10, seatsAvailable: 0 });

    await addSeats({ seats: 5 }, await createAdmin(), soldOut.id);
    const response = await book({ tickets: 5 }, user, soldOut.id);

    expect(response.status).toBe(201);
  });

  describe('rejects invalid requests', () => {
    const invalid: [description: string, seats: unknown][] = [
      ['zero seats', 0],
      ['a negative number', -10],
      ['a fractional number', 1.5],
      ['a non-numeric value', 'fifty'],
      ['a missing count', undefined],
    ];

    it.each(invalid)('refuses %s', async (_description, seats) => {
      const response = await addSeats(seats === undefined ? {} : { seats }, await createAdmin());

      expect(response.status).toBe(400);
      expect(await seatsAvailable()).toBe(100);
    });
  });

  describe('permissions', () => {
    it('refuses a regular user with 403', async () => {
      const response = await addSeats({ seats: 50 }, user);

      expect(response.status).toBe(403);
      expect(await seatsAvailable()).toBe(100);
    });

    it('refuses an anonymous request with 401', async () => {
      const response = await api().post(`/api/events/${event.id}/add-seats`).send({ seats: 50 });

      expect(response.status).toBe(401);
      expect(await seatsAvailable()).toBe(100);
    });

    it('answers 404 for an event that does not exist', async () => {
      const response = await addSeats(
        { seats: 10 },
        await createAdmin(),
        '11111111-1111-1111-1111-111111111111',
      );

      expect(response.status).toBe(404);
    });
  });
});
