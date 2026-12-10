import { beforeEach, describe, expect, it } from 'vitest';
import type { Event, User } from '@prisma/client';

import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/db.js';
import { api, authHeaderFor } from '../helpers/api.js';
import {
  createAdmin,
  createBooking,
  createEvent,
  createUser,
  daysFromNow,
} from '../helpers/factories.js';

beforeEach(resetDb);

let user: User;
let event: Event;

beforeEach(async () => {
  user = await createUser();
  event = await createEvent({ ticketPrice: '50.00', totalSeats: 100, seatsAvailable: 90 });
});

describe('GET /api/bookings/me', () => {
  function myBookings(as: User = user) {
    return api().get('/api/bookings/me').set('Authorization', authHeaderFor(as));
  }

  it('lists the caller’s bookings', async () => {
    await createBooking({ userId: user.id, eventId: event.id, tickets: 2 });

    const response = await myBookings();

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({ tickets: 2, status: 'CONFIRMED' });
  });

  it('includes the event so the list can be rendered without a second request', async () => {
    await createBooking({ userId: user.id, eventId: event.id });

    const response = await myBookings();

    expect(response.body[0].event).toMatchObject({
      id: event.id,
      name: event.name,
      venue: event.venue,
    });
  });

  it('never shows another person’s bookings', async () => {
    const someoneElse = await createUser();
    await createBooking({ userId: someoneElse.id, eventId: event.id, tickets: 5 });
    await createBooking({ userId: user.id, eventId: event.id, tickets: 1 });

    const response = await myBookings();

    expect(response.body).toHaveLength(1);
    expect(response.body[0].userId).toBe(user.id);
  });

  it('does not let an administrator see everyone’s bookings here', async () => {
    await createBooking({ userId: user.id, eventId: event.id });

    const response = await myBookings(await createAdmin());

    expect(response.body).toEqual([]);
  });

  it('returns the most recent booking first', async () => {
    await createBooking({
      userId: user.id,
      eventId: event.id,
      tickets: 1,
      bookedAt: daysFromNow(-10),
    });
    await createBooking({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      bookedAt: daysFromNow(-1),
    });
    await createBooking({
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      bookedAt: daysFromNow(-5),
    });

    const response = await myBookings();

    expect(response.body.map((booking: { tickets: number }) => booking.tickets)).toEqual([3, 2, 1]);
  });

  it('includes cancelled bookings, so the list is a history', async () => {
    await createBooking({ userId: user.id, eventId: event.id, status: 'CANCELLED' });

    const response = await myBookings();

    expect(response.body).toHaveLength(1);
    expect(response.body[0].status).toBe('CANCELLED');
  });

  it('returns an empty list for somebody who has booked nothing', async () => {
    const response = await myBookings();

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('refuses an anonymous request', async () => {
    const response = await api().get('/api/bookings/me');

    expect(response.status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  function cancel(bookingId: string, as: User = user) {
    return api().post(`/api/bookings/${bookingId}/cancel`).set('Authorization', authHeaderFor(as));
  }

  async function seatsAvailable(id: string = event.id): Promise<number> {
    const reloaded = await prisma.event.findUniqueOrThrow({ where: { id } });

    return reloaded.seatsAvailable;
  }

  it('marks the booking cancelled', async () => {
    const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 2 });

    const response = await cancel(booking.id);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('CANCELLED');
  });

  it('records when it was cancelled', async () => {
    const booking = await createBooking({ userId: user.id, eventId: event.id });

    await cancel(booking.id);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.cancelledAt).not.toBeNull();
    expect(stored.cancelledAt!.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('returns the tickets to the event', async () => {
    const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 4 });

    await cancel(booking.id);

    expect(await seatsAvailable()).toBe(94);
  });

  it('keeps the booking as a record rather than deleting it', async () => {
    const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 2 });

    await cancel(booking.id);

    expect(await prisma.booking.count({ where: { id: booking.id } })).toBe(1);
  });

  it('lets a freed seat be booked again', async () => {
    const soldOut = await createEvent({ totalSeats: 2, seatsAvailable: 0 });
    const booking = await createBooking({ userId: user.id, eventId: soldOut.id, tickets: 2 });

    await cancel(booking.id);
    const rebooked = await api()
      .post(`/api/events/${soldOut.id}/book`)
      .set('Authorization', authHeaderFor(await createUser()))
      .send({ tickets: 2 });

    expect(rebooked.status).toBe(201);
  });

  describe('only the person who booked may cancel', () => {
    it('refuses somebody else with 403 and changes nothing', async () => {
      const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 3 });

      const response = await cancel(booking.id, await createUser());

      expect(response.status).toBe(403);
      const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(stored.status).toBe('CONFIRMED');
      expect(await seatsAvailable()).toBe(90);
    });

    it('refuses an administrator too — the rule is the booker, not a role', async () => {
      const booking = await createBooking({ userId: user.id, eventId: event.id });

      const response = await cancel(booking.id, await createAdmin());

      expect(response.status).toBe(403);
    });

    it('refuses an anonymous request', async () => {
      const booking = await createBooking({ userId: user.id, eventId: event.id });

      const response = await api().post(`/api/bookings/${booking.id}/cancel`);

      expect(response.status).toBe(401);
    });
  });

  describe('a booking cannot be cancelled twice', () => {
    it('refuses the second attempt with 409', async () => {
      const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 2 });

      await cancel(booking.id);
      const second = await cancel(booking.id);

      expect(second.status).toBe(409);
      expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    });

    it('returns the tickets exactly once', async () => {
      const booking = await createBooking({ userId: user.id, eventId: event.id, tickets: 4 });

      await cancel(booking.id);
      await cancel(booking.id);

      expect(await seatsAvailable()).toBe(94);
    });

    it('returns the tickets exactly once even under simultaneous attempts', async () => {
      // Repeated, because whether concurrent requests actually overlap is a matter
      // of timing: a single round can pass by luck even when the guard is broken.
      // Verified by removing the guard and watching this fail.
      for (let round = 0; round < 5; round += 1) {
        const fresh = await createEvent({ totalSeats: 100, seatsAvailable: 90 });
        const booking = await createBooking({
          userId: user.id,
          eventId: fresh.id,
          tickets: 4,
        });

        const responses = await Promise.all(Array.from({ length: 8 }, () => cancel(booking.id)));

        expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
        expect(await seatsAvailable(fresh.id)).toBe(94);
      }
    });
  });

  describe('a booking cannot be cancelled once the event has started', () => {
    it('refuses with 400 and changes nothing', async () => {
      const started = await createEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });
      const booking = await createBooking({ userId: user.id, eventId: started.id, tickets: 2 });

      const response = await cancel(booking.id);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
      const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(stored.status).toBe('CONFIRMED');
      expect(await seatsAvailable(started.id)).toBe(10);
    });
  });

  it('answers 404 for a booking that does not exist', async () => {
    const response = await cancel('11111111-1111-1111-1111-111111111111');

    expect(response.status).toBe(404);
  });
});
