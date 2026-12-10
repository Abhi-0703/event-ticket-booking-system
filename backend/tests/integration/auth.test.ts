import { beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '../../src/lib/prisma.js';
import { verifyToken } from '../../src/lib/jwt.js';
import { resetDb } from '../helpers/db.js';
import { api } from '../helpers/api.js';
import { createUser } from '../helpers/factories.js';
import { hashPassword } from '../../src/lib/password.js';

beforeEach(resetDb);

const validRegistration = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'analytical-engine',
};

/** Registers a user who can then log in — the password must be really hashed. */
async function registerUser(overrides: Partial<typeof validRegistration> = {}) {
  return api()
    .post('/api/auth/register')
    .send({ ...validRegistration, ...overrides });
}

describe('POST /api/auth/register', () => {
  it('creates the account and returns a token with the user', async () => {
    const response = await registerUser();

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(response.body.user.id).toEqual(expect.any(String));
  });

  it('returns a token that identifies the new user', async () => {
    const response = await registerUser();

    const payload = verifyToken(response.body.token);

    expect(payload.sub).toBe(response.body.user.id);
    expect(payload.role).toBe('USER');
  });

  it('stores the password hashed, never in the clear', async () => {
    await registerUser();

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });

    expect(stored.passwordHash).not.toBe(validRegistration.password);
    expect(stored.passwordHash).not.toContain('analytical');
  });

  it('never exposes the password hash', async () => {
    const response = await registerUser();

    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('always creates a regular user, even when the body asks for admin', async () => {
    const response = await api()
      .post('/api/auth/register')
      .send({ ...validRegistration, role: 'ADMIN' });

    expect(response.body.user.role).toBe('USER');

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(stored.role).toBe('USER');
  });

  it('normalises the email so capitalisation cannot create a second account', async () => {
    await registerUser({ email: 'Ada@Example.COM' });

    const stored = await prisma.user.findUnique({ where: { email: 'ada@example.com' } });

    expect(stored).not.toBeNull();
  });

  describe('rejects invalid registrations', () => {
    it('refuses an email that is already registered', async () => {
      await registerUser();

      const response = await registerUser();

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EMAIL_TAKEN');
      expect(await prisma.user.count()).toBe(1);
    });

    it('refuses an email already registered in different capitalisation', async () => {
      await registerUser();

      const response = await registerUser({ email: 'ADA@example.com' });

      expect(response.status).toBe(409);
      expect(await prisma.user.count()).toBe(1);
    });

    it('refuses a malformed email', async () => {
      const response = await registerUser({ email: 'not-an-email' });

      expect(response.status).toBe(400);
      expect(await prisma.user.count()).toBe(0);
    });

    it('refuses a password shorter than 8 characters', async () => {
      const response = await registerUser({ password: 'short' });

      expect(response.status).toBe(400);
      expect(await prisma.user.count()).toBe(0);
    });

    it('refuses a blank name', async () => {
      const response = await registerUser({ name: '   ' });

      expect(response.status).toBe(400);
      expect(await prisma.user.count()).toBe(0);
    });

    it('refuses a request with no body at all', async () => {
      const response = await api().post('/api/auth/register').send({});

      expect(response.status).toBe(400);
    });

    it('names the offending fields so a form can show them inline', async () => {
      const response = await registerUser({ email: 'nope', password: 'x' });

      expect(response.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'email' }),
          expect.objectContaining({ field: 'password' }),
        ]),
      );
    });
  });
});

describe('POST /api/auth/login', () => {
  /** A user created the way registration would create one. */
  async function existingUser(password = 'analytical-engine') {
    return createUser({
      email: 'ada@example.com',
      name: 'Ada Lovelace',
      passwordHash: await hashPassword(password),
    });
  }

  it('returns a token and the user for correct credentials', async () => {
    const user = await existingUser();

    const response = await api()
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'analytical-engine' });

    expect(response.status).toBe(200);
    expect(verifyToken(response.body.token).sub).toBe(user.id);
    expect(response.body.user).toMatchObject({ email: 'ada@example.com', role: 'USER' });
  });

  it('accepts the email in any capitalisation', async () => {
    await existingUser();

    const response = await api()
      .post('/api/auth/login')
      .send({ email: 'ADA@Example.com', password: 'analytical-engine' });

    expect(response.status).toBe(200);
  });

  it('reports the role of an administrator', async () => {
    await createUser({
      email: 'admin@example.com',
      role: 'ADMIN',
      passwordHash: await hashPassword('admin-password'),
    });

    const response = await api()
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin-password' });

    expect(response.body.user.role).toBe('ADMIN');
    expect(verifyToken(response.body.token).role).toBe('ADMIN');
  });

  it('never exposes the password hash', async () => {
    await existingUser();

    const response = await api()
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'analytical-engine' });

    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  describe('rejects bad credentials', () => {
    it('refuses a wrong password', async () => {
      await existingUser();

      const response = await api()
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'wrong-password' });

      expect(response.status).toBe(401);
    });

    it('refuses an unknown email', async () => {
      const response = await api()
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'analytical-engine' });

      expect(response.status).toBe(401);
    });

    it('gives the same answer either way, so accounts cannot be enumerated', async () => {
      await existingUser();

      const wrongPassword = await api()
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: 'wrong-password' });

      const unknownEmail = await api()
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'analytical-engine' });

      expect(wrongPassword.status).toBe(unknownEmail.status);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });

    it('refuses a request missing the password', async () => {
      const response = await api().post('/api/auth/login').send({ email: 'ada@example.com' });

      expect(response.status).toBe(400);
    });
  });
});
