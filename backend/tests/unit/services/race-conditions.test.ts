import { describe, expect, it } from 'vitest';
import { Prisma, type PrismaClient } from '@prisma/client';

import { AuthService } from '../../../src/services/auth-service.js';
import { EventService } from '../../../src/services/event-service.js';
import { ConflictError } from '../../../src/errors/app-error.js';

/**
 * Services check for a duplicate before writing, so an ordinary clash gets a clear
 * message. But that check and the write are not atomic: two simultaneous requests
 * can both pass it, and the database rejects the loser.
 *
 * Provoking that through the API would mean winning a race on purpose. Instead the
 * services take their database client by constructor injection, so a fake can stand
 * in and fail the way Postgres would — which is the whole reason the dependency is
 * injected rather than imported.
 */

function uniqueViolationOn(column: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.10.1',
    meta: { target: [column] },
  });
}

describe('AuthService.register', () => {
  it('reports a conflict when the database rejects a duplicate email it did not see coming', async () => {
    const db = {
      user: {
        // The pre-check finds nothing: the competing request has not committed yet.
        findUnique: async () => null,
        create: async () => {
          throw uniqueViolationOn('email');
        },
      },
    } as unknown as PrismaClient;

    await expect(
      new AuthService(db).register({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'a-good-password',
      }),
    ).rejects.toThrow(
      expect.objectContaining({ code: 'EMAIL_TAKEN', status: 409 }) as unknown as Error,
    );
  });

  it('lets an unrelated database failure through rather than calling it a conflict', async () => {
    const db = {
      user: {
        findUnique: async () => null,
        create: async () => {
          throw new Error('connection reset');
        },
      },
    } as unknown as PrismaClient;

    await expect(
      new AuthService(db).register({
        name: 'Ada',
        email: 'ada@example.com',
        password: 'a-good-password',
      }),
    ).rejects.toThrow('connection reset');
  });
});

describe('EventService.create', () => {
  const input = {
    code: 'CONF-2026',
    name: 'Conference',
    venue: 'Hall',
    category: 'CONFERENCE' as const,
    startsAt: new Date(Date.now() + 86_400_000),
    ticketPrice: 10,
    totalSeats: 50,
  };

  it('reports a conflict when the database rejects a duplicate event code', async () => {
    const db = {
      event: {
        findUnique: async () => null,
        create: async () => {
          throw uniqueViolationOn('code');
        },
      },
    } as unknown as PrismaClient;

    await expect(new EventService(db).create(input)).rejects.toThrow(ConflictError);
  });

  it('lets an unrelated database failure through', async () => {
    const db = {
      event: {
        findUnique: async () => null,
        create: async () => {
          throw new Error('disk full');
        },
      },
    } as unknown as PrismaClient;

    await expect(new EventService(db).create(input)).rejects.toThrow('disk full');
  });
});
