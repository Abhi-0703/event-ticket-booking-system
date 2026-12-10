import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@prisma/client';

import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/db.js';
import { api, authHeaderFor } from '../helpers/api.js';
import { createAdmin, createEvent, createUser, daysFromNow } from '../helpers/factories.js';

beforeEach(resetDb);

const validEvent = {
  code: 'CONF-2026',
  name: 'Tech Conference 2026',
  venue: 'Convention Centre',
  category: 'CONFERENCE',
  startsAt: daysFromNow(30).toISOString(),
  ticketPrice: 149.5,
  totalSeats: 200,
};

async function admin(): Promise<User> {
  return createAdmin();
}

function postEvent(as: User, body: Record<string, unknown> = {}) {
  return api()
    .post('/api/events')
    .set('Authorization', authHeaderFor(as))
    .send({ ...validEvent, ...body });
}

describe('POST /api/events', () => {
  it('lets an administrator create an event', async () => {
    const response = await postEvent(await admin());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      code: 'CONF-2026',
      name: 'Tech Conference 2026',
      venue: 'Convention Centre',
      category: 'CONFERENCE',
      totalSeats: 200,
    });
    expect(response.body.id).toEqual(expect.any(String));
  });

  it('opens the event with every seat available', async () => {
    const response = await postEvent(await admin(), { totalSeats: 150 });

    expect(response.body.seatsAvailable).toBe(150);
  });

  it('reports the ticket price exactly, to two decimal places', async () => {
    const response = await postEvent(await admin(), { ticketPrice: 149.5 });

    expect(response.body.ticketPrice).toBe('149.50');
  });

  it('normalises the event code to upper case', async () => {
    const response = await postEvent(await admin(), { code: 'conf-2026' });

    expect(response.body.code).toBe('CONF-2026');
  });

  describe('permissions', () => {
    it('refuses an anonymous request with 401', async () => {
      const response = await api().post('/api/events').send(validEvent);

      expect(response.status).toBe(401);
      expect(await prisma.event.count()).toBe(0);
    });

    it('refuses a regular user with 403', async () => {
      const response = await postEvent(await createUser());

      expect(response.status).toBe(403);
      expect(await prisma.event.count()).toBe(0);
    });
  });

  describe('the event code is unique', () => {
    it('refuses a code that already exists', async () => {
      const as = await admin();
      await postEvent(as);

      const response = await postEvent(as, { name: 'A different event' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
      expect(await prisma.event.count()).toBe(1);
    });

    it('refuses a code that exists in different capitalisation', async () => {
      const as = await admin();
      await postEvent(as, { code: 'CONF-2026' });

      const response = await postEvent(as, { code: 'conf-2026' });

      expect(response.status).toBe(409);
      expect(await prisma.event.count()).toBe(1);
    });
  });

  describe('rejects invalid events', () => {
    const invalid: [description: string, body: Record<string, unknown>][] = [
      ['a blank code', { code: '  ' }],
      ['a blank name', { name: '' }],
      ['a blank venue', { venue: '' }],
      ['an unknown category', { category: 'FESTIVAL' }],
      ['a missing category', { category: undefined }],
      ['a date that is not a date', { startsAt: 'next tuesday' }],
      ['a negative ticket price', { ticketPrice: -1 }],
      ['a price with more than two decimal places', { ticketPrice: 10.999 }],
      ['zero seats', { totalSeats: 0 }],
      ['a fractional seat count', { totalSeats: 10.5 }],
      ['a negative seat count', { totalSeats: -5 }],
    ];

    it.each(invalid)('refuses %s', async (_description, body) => {
      const response = await postEvent(await admin(), body);

      expect(response.status).toBe(400);
      expect(await prisma.event.count()).toBe(0);
    });

    it('accepts a free event', async () => {
      const response = await postEvent(await admin(), { ticketPrice: 0 });

      expect(response.status).toBe(201);
      expect(response.body.ticketPrice).toBe('0.00');
    });

    it('names the offending fields', async () => {
      const response = await postEvent(await admin(), { totalSeats: 0, category: 'FESTIVAL' });

      expect(response.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'totalSeats' }),
          expect.objectContaining({ field: 'category' }),
        ]),
      );
    });
  });
});

describe('GET /api/events', () => {
  it('lists upcoming events', async () => {
    await createEvent({ name: 'Upcoming', startsAt: daysFromNow(5) });

    const response = await api().get('/api/events').set('Authorization', authHeaderFor(await createUser()));

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].name).toBe('Upcoming');
  });

  it('leaves out events that have already started', async () => {
    await createEvent({ name: 'Finished', startsAt: daysFromNow(-1) });
    await createEvent({ name: 'Upcoming', startsAt: daysFromNow(1) });

    const response = await api().get('/api/events').set('Authorization', authHeaderFor(await createUser()));

    expect(response.body.map((event: { name: string }) => event.name)).toEqual(['Upcoming']);
  });

  it('returns the soonest event first', async () => {
    await createEvent({ name: 'Third', startsAt: daysFromNow(30) });
    await createEvent({ name: 'First', startsAt: daysFromNow(2) });
    await createEvent({ name: 'Second', startsAt: daysFromNow(10) });

    const response = await api().get('/api/events').set('Authorization', authHeaderFor(await createUser()));

    expect(response.body.map((event: { name: string }) => event.name)).toEqual([
      'First',
      'Second',
      'Third',
    ]);
  });

  it('returns an empty list rather than an error when there is nothing on', async () => {
    const response = await api().get('/api/events').set('Authorization', authHeaderFor(await createUser()));

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('refuses an anonymous request', async () => {
    const response = await api().get('/api/events');

    expect(response.status).toBe(401);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an administrator change an event', async () => {
    const event = await createEvent({ name: 'Old name', venue: 'Old venue' });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({ name: 'New name', venue: 'New venue' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: 'New name', venue: 'New venue' });
  });

  it('leaves fields that were not supplied untouched', async () => {
    const event = await createEvent({ name: 'Original', venue: 'Original venue' });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({ name: 'Renamed' });

    expect(response.body.venue).toBe('Original venue');
  });

  it('allows an event to keep its own code', async () => {
    const event = await createEvent({ code: 'SAME-CODE' });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({ code: 'SAME-CODE', name: 'Renamed' });

    expect(response.status).toBe(200);
    expect(response.body.name).toBe('Renamed');
  });

  it('refuses a code belonging to another event', async () => {
    await createEvent({ code: 'TAKEN' });
    const event = await createEvent({ code: 'MINE' });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({ code: 'TAKEN' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('answers 404 for an event that does not exist', async () => {
    const response = await api()
      .put('/api/events/11111111-1111-1111-1111-111111111111')
      .set('Authorization', authHeaderFor(await admin()))
      .send({ name: 'Renamed' });

    expect(response.status).toBe(404);
  });

  it('refuses a regular user with 403', async () => {
    const event = await createEvent({ name: 'Untouched' });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await createUser()))
      .send({ name: 'Hijacked' });

    expect(response.status).toBe(403);
    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchanged.name).toBe('Untouched');
  });

  it('refuses an anonymous request with 401', async () => {
    const event = await createEvent();

    const response = await api().put(`/api/events/${event.id}`).send({ name: 'Hijacked' });

    expect(response.status).toBe(401);
  });

  it('refuses an empty update', async () => {
    const event = await createEvent();

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({});

    expect(response.status).toBe(400);
  });

  it('refuses to change seat counts, which are managed through add-seats', async () => {
    const event = await createEvent({ totalSeats: 100, seatsAvailable: 40 });

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()))
      .send({ name: 'Renamed', totalSeats: 500, seatsAvailable: 500 });

    const unchanged = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(response.status).toBe(200);
    expect(unchanged.totalSeats).toBe(100);
    expect(unchanged.seatsAvailable).toBe(40);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an administrator delete an event', async () => {
    const event = await createEvent();

    const response = await api()
      .delete(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()));

    expect(response.status).toBe(204);
    expect(await prisma.event.count()).toBe(0);
  });

  it('answers 404 for an event that does not exist', async () => {
    const response = await api()
      .delete('/api/events/11111111-1111-1111-1111-111111111111')
      .set('Authorization', authHeaderFor(await admin()));

    expect(response.status).toBe(404);
  });

  it('refuses a regular user with 403', async () => {
    const event = await createEvent();

    const response = await api()
      .delete(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await createUser()));

    expect(response.status).toBe(403);
    expect(await prisma.event.count()).toBe(1);
  });

  it('refuses an anonymous request with 401', async () => {
    const event = await createEvent();

    const response = await api().delete(`/api/events/${event.id}`);

    expect(response.status).toBe(401);
    expect(await prisma.event.count()).toBe(1);
  });

  it('refuses to delete an event people have booked', async () => {
    // Deleting would cascade and destroy their booking records, so the admin is
    // told to cancel the bookings first.
    const event = await createEvent();
    const user = await createUser();
    await prisma.booking.create({
      data: { userId: user.id, eventId: event.id, tickets: 2, totalPrice: '100.00' },
    });

    const response = await api()
      .delete(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count()).toBe(1);
  });

  it('allows deleting an event whose bookings were all cancelled', async () => {
    const event = await createEvent();
    const user = await createUser();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: '100.00',
        status: 'CANCELLED',
      },
    });

    const response = await api()
      .delete(`/api/events/${event.id}`)
      .set('Authorization', authHeaderFor(await admin()));

    expect(response.status).toBe(204);
  });
});
