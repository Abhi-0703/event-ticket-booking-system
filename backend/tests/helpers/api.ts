import request from 'supertest';

import { createApp } from '../../src/app.js';
import { signToken } from '../../src/lib/jwt.js';
import type { User } from '@prisma/client';

/** A Supertest agent against a fresh instance of the real application. */
export function api() {
  return request(createApp());
}

/** A bearer token for an existing user, for tests that need to be logged in. */
export function tokenFor(user: Pick<User, 'id' | 'role'>): string {
  return signToken({ sub: user.id, role: user.role });
}

/** The Authorization header value for an existing user. */
export function authHeaderFor(user: Pick<User, 'id' | 'role'>): string {
  return `Bearer ${tokenFor(user)}`;
}
