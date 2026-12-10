import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';

import { loadEnv } from '../config/env.js';
import { UnauthorizedError } from '../errors/app-error.js';

/** What a token asserts: who the caller is, and what they are allowed to do. */
export interface TokenPayload {
  sub: string;
  role: Role;
}

export function signToken(payload: TokenPayload): string {
  const env = loadEnv();

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/**
 * Verifies a token and returns its payload.
 *
 * Every failure — bad signature, expiry, malformed input, or a payload missing the
 * fields we rely on — becomes the same UnauthorizedError. Distinguishing them in the
 * response would tell an attacker which part of a forgery attempt to fix.
 *
 * @throws UnauthorizedError
 */
export function verifyToken(token: string): TokenPayload {
  let decoded: unknown;

  try {
    decoded = jwt.verify(token, loadEnv().JWT_SECRET);
  } catch {
    throw new UnauthorizedError('Your session is invalid or has expired. Please log in again.');
  }

  if (!isTokenPayload(decoded)) {
    throw new UnauthorizedError('Your session is invalid or has expired. Please log in again.');
  }

  return { sub: decoded.sub, role: decoded.role };
}

/**
 * A token we signed ourselves could still be an old one from before a payload change,
 * so the shape is checked rather than assumed.
 */
function isTokenPayload(value: unknown): value is TokenPayload {
  if (typeof value !== 'object' || value === null) return false;

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.sub === 'string' &&
    (candidate.role === 'USER' || candidate.role === 'ADMIN')
  );
}
