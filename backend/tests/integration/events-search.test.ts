import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@prisma/client';

import { resetDb } from '../helpers/db.js';
import { api, authHeaderFor } from '../helpers/api.js';
import { createEvent, createUser, daysFromNow } from '../helpers/factories.js';

beforeEach(resetDb);

let caller: User;

beforeEach(async () => {
  caller = await createUser();
});

/** Runs a search and returns the matching event names, in the order the API gave them. */
async function search(query: Record<string, string> = {}): Promise<string[]> {
  const response = await api()
    .get('/api/events/search')
    .query(query)
    .set('Authorization', authHeaderFor(caller));

  expect(response.status).toBe(200);

  return response.body.map((event: { name: string }) => event.name);
}

function searchRaw(query: Record<string, string>) {
  return api().get('/api/events/search').query(query).set('Authorization', authHeaderFor(caller));
}

describe('GET /api/events/search', () => {
  describe('by name', () => {
    beforeEach(async () => {
      await createEvent({ name: 'Summer Jazz Festival' });
      await createEvent({ name: 'Winter Rock Concert' });
    });

    it('matches part of a name', async () => {
      expect(await search({ name: 'Jazz' })).toEqual(['Summer Jazz Festival']);
    });

    it('ignores capitalisation', async () => {
      expect(await search({ name: 'jAzZ' })).toEqual(['Summer Jazz Festival']);
    });

    it('returns an empty list when nothing matches', async () => {
      expect(await search({ name: 'Opera' })).toEqual([]);
    });
  });

  describe('by venue', () => {
    beforeEach(async () => {
      await createEvent({ name: 'At the park', venue: 'Central Park Arena' });
      await createEvent({ name: 'At the hall', venue: 'City Hall' });
    });

    it('matches part of a venue, ignoring capitalisation', async () => {
      expect(await search({ venue: 'central park' })).toEqual(['At the park']);
    });
  });

  describe('by category', () => {
    beforeEach(async () => {
      await createEvent({ name: 'A concert', category: 'CONCERT' });
      await createEvent({ name: 'A conference', category: 'CONFERENCE' });
    });

    it('matches the category exactly', async () => {
      expect(await search({ category: 'CONFERENCE' })).toEqual(['A conference']);
    });

    it('refuses a category that does not exist', async () => {
      const response = await searchRaw({ category: 'FESTIVAL' });

      expect(response.status).toBe(400);
    });
  });

  describe('by date range', () => {
    beforeEach(async () => {
      await createEvent({ name: 'Soon', startsAt: daysFromNow(5) });
      await createEvent({ name: 'Mid', startsAt: daysFromNow(15) });
      await createEvent({ name: 'Late', startsAt: daysFromNow(40) });
    });

    it('finds events from a date onwards', async () => {
      expect(await search({ from: daysFromNow(10).toISOString() })).toEqual(['Mid', 'Late']);
    });

    it('finds events up to a date', async () => {
      expect(await search({ to: daysFromNow(20).toISOString() })).toEqual(['Soon', 'Mid']);
    });

    it('finds events between two dates', async () => {
      expect(
        await search({
          from: daysFromNow(10).toISOString(),
          to: daysFromNow(20).toISOString(),
        }),
      ).toEqual(['Mid']);
    });

    it('includes an event falling exactly on either boundary', async () => {
      const exactly = daysFromNow(25);
      await createEvent({ name: 'Boundary', startsAt: exactly });

      expect(await search({ from: exactly.toISOString(), to: exactly.toISOString() })).toEqual([
        'Boundary',
      ]);
    });

    it('refuses a range that ends before it starts', async () => {
      const response = await searchRaw({
        from: daysFromNow(20).toISOString(),
        to: daysFromNow(10).toISOString(),
      });

      expect(response.status).toBe(400);
    });

    it('refuses a date that is not a date', async () => {
      const response = await searchRaw({ from: 'sometime next week' });

      expect(response.status).toBe(400);
    });
  });

  describe('by price range', () => {
    beforeEach(async () => {
      await createEvent({ name: 'Cheap', ticketPrice: '10.00' });
      await createEvent({ name: 'Mid', ticketPrice: '50.00' });
      await createEvent({ name: 'Pricey', ticketPrice: '200.00' });
    });

    it('finds events at or above a minimum', async () => {
      expect((await search({ minPrice: '50' })).sort()).toEqual(['Mid', 'Pricey']);
    });

    it('finds events at or below a maximum', async () => {
      expect((await search({ maxPrice: '50' })).sort()).toEqual(['Cheap', 'Mid']);
    });

    it('treats both bounds as inclusive', async () => {
      expect(await search({ minPrice: '50', maxPrice: '50' })).toEqual(['Mid']);
    });

    it('refuses a minimum above the maximum', async () => {
      const response = await searchRaw({ minPrice: '100', maxPrice: '10' });

      expect(response.status).toBe(400);
    });

    it('refuses a negative price', async () => {
      const response = await searchRaw({ minPrice: '-5' });

      expect(response.status).toBe(400);
    });
  });

  describe('combining filters', () => {
    beforeEach(async () => {
      await createEvent({
        name: 'Jazz at the Park',
        venue: 'Central Park',
        category: 'CONCERT',
        ticketPrice: '45.00',
        startsAt: daysFromNow(10),
      });
      await createEvent({
        name: 'Jazz at the Hall',
        venue: 'City Hall',
        category: 'CONCERT',
        ticketPrice: '150.00',
        startsAt: daysFromNow(10),
      });
      await createEvent({
        name: 'Rock at the Park',
        venue: 'Central Park',
        category: 'CONCERT',
        ticketPrice: '45.00',
        startsAt: daysFromNow(10),
      });
    });

    it('applies every filter together', async () => {
      expect(
        await search({
          name: 'jazz',
          venue: 'central park',
          category: 'CONCERT',
          maxPrice: '100',
          from: daysFromNow(5).toISOString(),
        }),
      ).toEqual(['Jazz at the Park']);
    });

    it('returns nothing when the filters cannot all be satisfied', async () => {
      expect(await search({ name: 'jazz', venue: 'city hall', maxPrice: '100' })).toEqual([]);
    });
  });

  describe('defaults and edges', () => {
    it('returns every upcoming event, soonest first, when no filter is given', async () => {
      await createEvent({ name: 'Third', startsAt: daysFromNow(30) });
      await createEvent({ name: 'First', startsAt: daysFromNow(2) });
      await createEvent({ name: 'Second', startsAt: daysFromNow(10) });

      expect(await search()).toEqual(['First', 'Second', 'Third']);
    });

    it('never returns an event that has already started', async () => {
      await createEvent({ name: 'Finished', startsAt: daysFromNow(-5) });
      await createEvent({ name: 'Upcoming', startsAt: daysFromNow(5) });

      expect(await search({ name: '' })).toEqual(['Upcoming']);
    });

    it('excludes past events even when the date range covers them', async () => {
      await createEvent({ name: 'Finished', startsAt: daysFromNow(-5) });

      expect(await search({ from: daysFromNow(-30).toISOString() })).toEqual([]);
    });

    it('ignores blank filters, as a form sending every field would produce', async () => {
      await createEvent({ name: 'Only event' });

      expect(
        await search({ name: '', venue: '', category: '', minPrice: '', maxPrice: '', from: '' }),
      ).toEqual(['Only event']);
    });

    it('includes past events when asked to', async () => {
      // The admin screen manages the whole catalogue, including events that have
      // finished — which the default upcoming-only view can never show.
      await createEvent({ name: 'Finished', startsAt: daysFromNow(-5) });
      await createEvent({ name: 'Upcoming', startsAt: daysFromNow(5) });

      expect((await search({ includePast: 'true' })).sort()).toEqual(['Finished', 'Upcoming']);
    });

    it('still excludes past events when the flag is false', async () => {
      await createEvent({ name: 'Finished', startsAt: daysFromNow(-5) });
      await createEvent({ name: 'Upcoming', startsAt: daysFromNow(5) });

      expect(await search({ includePast: 'false' })).toEqual(['Upcoming']);
    });

    it('combines including past events with the other filters', async () => {
      await createEvent({ name: 'Old concert', startsAt: daysFromNow(-5), category: 'CONCERT' });
      await createEvent({ name: 'Old play', startsAt: daysFromNow(-5), category: 'THEATRE' });

      expect(await search({ includePast: 'true', category: 'CONCERT' })).toEqual(['Old concert']);
    });

    it('refuses a value that is neither true nor false', async () => {
      // Guards against the classic coercion trap where "false" reads as true.
      const response = await searchRaw({ includePast: 'yes' });

      expect(response.status).toBe(400);
    });

    it('is not swallowed by the :id routes', async () => {
      const response = await searchRaw({});

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
    });

    it('refuses an anonymous request', async () => {
      const response = await api().get('/api/events/search');

      expect(response.status).toBe(401);
    });
  });
});
