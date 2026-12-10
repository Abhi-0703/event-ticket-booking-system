import type { RequestHandler } from 'express';

import { prisma } from '../lib/prisma.js';
import { verifyToken } from '../lib/jwt.js';
import { UnauthorizedError } from '../errors/app-error.js';
import { toPublicUser } from '../mappers/user.js';

/**
 * Requires a valid bearer token and attaches the caller to `req.user`.
 *
 * The user is loaded from the database on every request rather than trusted from the
 * token. That costs one primary-key lookup and buys correctness: a deleted account
 * loses access immediately, and a changed role takes effect at once instead of
 * lingering until the token expires. A stale `role` claim in a token is ignored.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = bearerToken(req.headers.authorization);

  if (token === undefined) {
    next(new UnauthorizedError('You must be logged in to do that.'));
    return;
  }

  // Throws UnauthorizedError on a bad signature, expiry or malformed token.
  const payload = verifyToken(token);

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });

  if (user === null) {
    next(new UnauthorizedError('Your session is no longer valid. Please log in again.'));
    return;
  }

  req.user = toPublicUser(user);
  next();
};

/** Extracts the token from an `Authorization: Bearer <token>` header. */
function bearerToken(header: string | undefined): string | undefined {
  if (header === undefined) return undefined;

  const [scheme, token, ...rest] = header.trim().split(/\s+/);

  if (scheme?.toLowerCase() !== 'bearer') return undefined;
  if (token === undefined || rest.length > 0) return undefined;

  return token;
}
