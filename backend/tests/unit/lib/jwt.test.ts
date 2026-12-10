import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';

import { loadEnv } from '../../../src/config/env.js';
import { signToken, verifyToken } from '../../../src/lib/jwt.js';
import { UnauthorizedError } from '../../../src/errors/app-error.js';

const payload = { sub: 'user-123', role: 'USER' as const };

describe('signToken', () => {
  it('produces a token that carries the subject and role back', () => {
    const decoded = verifyToken(signToken(payload));

    expect(decoded.sub).toBe('user-123');
    expect(decoded.role).toBe('USER');
  });
});

describe('verifyToken', () => {
  it('rejects a token signed with a different secret', () => {
    const forged = jwt.sign(payload, 'a-completely-different-secret-value');

    expect(() => verifyToken(forged)).toThrow(UnauthorizedError);
  });

  it('rejects a tampered token', () => {
    const token = signToken(payload);
    const tampered = `${token.slice(0, -4)}AAAA`;

    expect(() => verifyToken(tampered)).toThrow(UnauthorizedError);
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign(payload, loadEnv().JWT_SECRET, { expiresIn: '-1s' });

    expect(() => verifyToken(expired)).toThrow(UnauthorizedError);
  });

  it('rejects a string that is not a token at all', () => {
    expect(() => verifyToken('not-a-token')).toThrow(UnauthorizedError);
  });

  it('rejects a token whose payload is missing the role', () => {
    const incomplete = jwt.sign({ sub: 'user-123' }, loadEnv().JWT_SECRET);

    expect(() => verifyToken(incomplete)).toThrow(UnauthorizedError);
  });
});
