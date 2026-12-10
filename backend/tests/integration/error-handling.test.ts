import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

import { resetDb } from '../helpers/db.js';
import { api, authHeaderFor } from '../helpers/api.js';
import { createAdmin, createEvent, createUser } from '../helpers/factories.js';
import { errorHandler } from '../../src/middleware/error-handler.js';

beforeEach(resetDb);

describe('every failure uses the same envelope', () => {
  /**
   * A sweep across the real API. A client branches on `error.code`, so the shape has
   * to hold for every status an endpoint can return — not just the ones a particular
   * feature's tests happened to cover.
   */
  it.each([
    ['401 unauthenticated', () => api().get('/api/events')],
    ['404 unknown route', () => api().get('/api/nothing-here')],
    [
      '400 invalid body',
      async () => api().post('/api/auth/register').send({ email: 'nope', password: 'x' }),
    ],
    [
      '401 bad credentials',
      async () => api().post('/api/auth/login').send({ email: 'a@b.com', password: 'wrong-one' }),
    ],
    [
      '403 not an admin',
      async () =>
        api()
          .post('/api/events')
          .set('Authorization', authHeaderFor(await createUser()))
          .send({}),
    ],
    [
      '404 missing event',
      async () =>
        api()
          .delete('/api/events/11111111-1111-1111-1111-111111111111')
          .set('Authorization', authHeaderFor(await createAdmin())),
    ],
    [
      '409 duplicate',
      async () => {
        await createEvent({ code: 'TAKEN' });
        return api()
          .post('/api/events')
          .set('Authorization', authHeaderFor(await createAdmin()))
          .send({
            code: 'TAKEN',
            name: 'Clash',
            venue: 'Somewhere',
            category: 'CONCERT',
            startsAt: new Date(Date.now() + 86_400_000).toISOString(),
            ticketPrice: 10,
            totalSeats: 10,
          });
      },
    ],
  ])('%s', async (_name, send) => {
    const response = await send();

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.body.error).toBeDefined();
    expect(typeof response.body.error.code).toBe('string');
    expect(response.body.error.code).not.toBe('');
    expect(typeof response.body.error.message).toBe('string');
    expect(response.body.error.message).not.toBe('');
    // Nothing outside the envelope — no stack, no raw prisma payload.
    expect(Object.keys(response.body)).toEqual(['error']);
  });
});

describe('malformed requests', () => {
  it('answers 400, not 500, when the body is not valid JSON', async () => {
    const response = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "ada@example.com", password}');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MALFORMED_JSON');
  });

  it('answers 413 when the body is too large to accept', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ name: 'x'.repeat(200_000), email: 'a@b.com', password: 'password123' });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('unexpected failures', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  afterEach(() => {
    consoleError.mockClear();
  });

  /** A throwaway app whose route blows up the way a genuine bug would. */
  function appThatThrows(error: Error) {
    const app = express();

    app.get('/boom', () => {
      throw error;
    });
    app.use(errorHandler);

    return app;
  }

  it('answers 500 without leaking what actually went wrong', async () => {
    const response = await request(
      appThatThrows(new Error('connection to postgres://user:hunter2@db failed')),
    ).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('hunter2');
    expect(JSON.stringify(response.body)).not.toContain('postgres://');
  });

  it('never returns a stack trace', async () => {
    const response = await request(appThatThrows(new Error('boom'))).get('/boom');

    expect(JSON.stringify(response.body)).not.toContain('at ');
    expect(response.body.error.stack).toBeUndefined();
  });

  it('logs the real error rather than swallowing it', async () => {
    await request(appThatThrows(new Error('something diagnostic'))).get('/boom');

    expect(consoleError).toHaveBeenCalled();
  });
});

describe('security headers and CORS', () => {
  it('allows the configured frontend origin', async () => {
    const response = await api().get('/api/health').set('Origin', 'http://localhost:5173');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('sets the headers helmet provides', async () => {
    const response = await api().get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('does not advertise the server technology', async () => {
    const response = await api().get('/api/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
