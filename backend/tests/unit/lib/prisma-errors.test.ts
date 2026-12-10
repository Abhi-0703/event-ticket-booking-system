import { describe, expect, it } from 'vitest';
import { Prisma } from '@prisma/client';

import { isUniqueConstraintViolation } from '../../../src/lib/prisma-errors.js';

/**
 * This helper is the backstop for a race: two requests both pass a service's
 * "is this code free?" check, and the database rejects the loser. That is hard to
 * provoke through the API on purpose, so the detection is tested directly here.
 */

function uniqueViolation(target: string | string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.10.1',
    meta: { target },
  });
}

describe('isUniqueConstraintViolation', () => {
  it('recognises a unique constraint violation', () => {
    expect(isUniqueConstraintViolation(uniqueViolation(['email']))).toBe(true);
  });

  it('matches when the named column is the one that clashed', () => {
    expect(isUniqueConstraintViolation(uniqueViolation(['email']), 'email')).toBe(true);
  });

  it('does not match a clash on a different column', () => {
    expect(isUniqueConstraintViolation(uniqueViolation(['code']), 'email')).toBe(false);
  });

  it('handles a target given as a bare string', () => {
    expect(isUniqueConstraintViolation(uniqueViolation('code'), 'code')).toBe(true);
    expect(isUniqueConstraintViolation(uniqueViolation('code'), 'email')).toBe(false);
  });

  it('ignores other Prisma errors', () => {
    const notFound = new Prisma.PrismaClientKnownRequestError('Not found', {
      code: 'P2025',
      clientVersion: '7.10.1',
    });

    expect(isUniqueConstraintViolation(notFound)).toBe(false);
  });

  it('ignores errors that did not come from Prisma', () => {
    expect(isUniqueConstraintViolation(new Error('something else'))).toBe(false);
    expect(isUniqueConstraintViolation('not an error')).toBe(false);
    expect(isUniqueConstraintViolation(undefined)).toBe(false);
  });
});
