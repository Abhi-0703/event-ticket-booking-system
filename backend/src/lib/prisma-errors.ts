import { Prisma } from '@prisma/client';

/**
 * True when Prisma rejected a write because it would duplicate a unique value.
 *
 * Services check for a conflict before writing so they can return a friendly error,
 * but that check and the write are not atomic: two simultaneous requests can both
 * pass it. The database constraint is what actually guarantees uniqueness, and this
 * turns its rejection back into a clear response.
 *
 * @param field when given, only matches a violation on that specific column.
 */
export function isUniqueConstraintViolation(error: unknown, field?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }

  if (field === undefined) return true;

  const target = error.meta?.target;

  return Array.isArray(target) ? target.includes(field) : target === field;
}
