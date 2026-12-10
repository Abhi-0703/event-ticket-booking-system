import { beforeEach, describe, expect, it } from 'vitest';
import express, { type RequestHandler } from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';

import { loadEnv } from '../../src/config/env.js';
import { prisma } from '../../src/lib/prisma.js';
import { signToken } from '../../src/lib/jwt.js';
import { authenticate } from '../../src/middleware/authenticate.js';
import { requireAdmin } from '../../src/middleware/require-admin.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { resetDb } from '../helpers/db.js';
import { authHeaderFor } from '../helpers/api.js';
import { createAdmin, createUser } from '../helpers/factories.js';

beforeEach(resetDb);

/**
 * The guards are exercised on a throwaway app rather than a production route, so the
 * tests describe the middleware itself and no probe endpoint has to exist in the API.
 */
function appGuardedBy(...guards: RequestHandler[]) {
  const app = express();

  app.get('/probe', ...guards, (req, res) => {
    res.json({ user: req.user });
  });
  app.use(errorHandler);

  return app;
}

describe('authenticate', () => {
  it('lets a request through and attaches the user', async () => {
    const user = await createUser({ name: 'Ada Lovelace' });

    const response = await request(appGuardedBy(authenticate))
      .get('/probe')
      .set('Authorization', authHeaderFor(user));

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: user.id, name: 'Ada Lovelace', role: 'USER' });
  });

  it('never exposes the password hash on the attached user', async () => {
    const user = await createUser();

    const response = await request(appGuardedBy(authenticate))
      .get('/probe')
      .set('Authorization', authHeaderFor(user));

    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('reads the role from the database, not from the token', async () => {
    // A token issued while the user was an admin must not outlive the demotion.
    const user = await createUser({ role: 'USER' });
    const staleAdminToken = signToken({ sub: user.id, role: 'ADMIN' });

    const response = await request(appGuardedBy(authenticate))
      .get('/probe')
      .set('Authorization', `Bearer ${staleAdminToken}`);

    expect(response.body.user.role).toBe('USER');
  });

  describe('rejects a request that is not properly authenticated', () => {
    const cases: [name: string, header: string | undefined][] = [
      ['no Authorization header', undefined],
      ['an empty Authorization header', ''],
      ['a scheme other than Bearer', 'Basic dXNlcjpwYXNz'],
      ['Bearer with no token', 'Bearer'],
      ['a token that is not a JWT', 'Bearer not-a-token'],
    ];

    it.each(cases)('refuses %s', async (_name, header) => {
      const probe = request(appGuardedBy(authenticate)).get('/probe');

      const response = await (header === undefined ? probe : probe.set('Authorization', header));

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('refuses a token signed with a different secret', async () => {
      const user = await createUser();
      const forged = jwt.sign({ sub: user.id, role: 'USER' }, 'some-other-signing-secret');

      const response = await request(appGuardedBy(authenticate))
        .get('/probe')
        .set('Authorization', `Bearer ${forged}`);

      expect(response.status).toBe(401);
    });

    it('refuses an expired token', async () => {
      const user = await createUser();
      const expired = jwt.sign({ sub: user.id, role: 'USER' }, loadEnv().JWT_SECRET, {
        expiresIn: '-1s',
      });

      const response = await request(appGuardedBy(authenticate))
        .get('/probe')
        .set('Authorization', `Bearer ${expired}`);

      expect(response.status).toBe(401);
    });

    it('refuses a token whose user has since been deleted', async () => {
      const user = await createUser();
      const header = authHeaderFor(user);

      await prisma.user.delete({ where: { id: user.id } });

      const response = await request(appGuardedBy(authenticate))
        .get('/probe')
        .set('Authorization', header);

      expect(response.status).toBe(401);
    });
  });
});

describe('requireAdmin', () => {
  it('lets an administrator through', async () => {
    const admin = await createAdmin();

    const response = await request(appGuardedBy(authenticate, requireAdmin))
      .get('/probe')
      .set('Authorization', authHeaderFor(admin));

    expect(response.status).toBe(200);
  });

  it('refuses an authenticated regular user with 403, not 401', async () => {
    const user = await createUser();

    const response = await request(appGuardedBy(authenticate, requireAdmin))
      .get('/probe')
      .set('Authorization', authHeaderFor(user));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('refuses an anonymous request with 401', async () => {
    const response = await request(appGuardedBy(authenticate, requireAdmin)).get('/probe');

    expect(response.status).toBe(401);
  });

  it('refuses on its own if it is ever mounted without authenticate', async () => {
    // Defensive: in the real routes `authenticate` always runs first, so this guard
    // would never fire. It exists so a future route that forgets it fails closed
    // rather than treating an anonymous caller as an administrator.
    const response = await request(appGuardedBy(requireAdmin)).get('/probe');

    expect(response.status).toBe(401);
  });

  it('refuses a user who only claims to be an admin in their token', async () => {
    const user = await createUser({ role: 'USER' });
    const forgedClaim = signToken({ sub: user.id, role: 'ADMIN' });

    const response = await request(appGuardedBy(authenticate, requireAdmin))
      .get('/probe')
      .set('Authorization', `Bearer ${forgedClaim}`);

    expect(response.status).toBe(403);
  });
});
