import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../../src/config/env.js';

/**
 * A missing or malformed environment variable should stop the process at boot with a
 * message naming the offender — not surface later as a confusing runtime failure.
 */

const validEnv = {
  DATABASE_URL: 'postgresql://ticketing:ticketing@localhost:5432/ticketing_dev',
  JWT_SECRET: 'a-sufficiently-long-development-secret',
};

describe('parseEnv', () => {
  it('accepts a minimal valid environment', () => {
    const env = parseEnv(validEnv);

    expect(env.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(env.JWT_SECRET).toBe(validEnv.JWT_SECRET);
  });

  it('applies defaults for every optional variable', () => {
    const env = parseEnv(validEnv);

    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.JWT_EXPIRES_IN).toBe('7d');
    expect(env.CORS_ORIGIN).toBe('http://localhost:5173');
  });

  it('coerces PORT to a number', () => {
    const env = parseEnv({ ...validEnv, PORT: '8080' });

    expect(env.PORT).toBe(8080);
  });

  describe('rejects an invalid environment', () => {
    it('names the missing variable when DATABASE_URL is absent', () => {
      expect(() => parseEnv({ JWT_SECRET: validEnv.JWT_SECRET })).toThrow(/DATABASE_URL/);
    });

    it('names the missing variable when JWT_SECRET is absent', () => {
      expect(() => parseEnv({ DATABASE_URL: validEnv.DATABASE_URL })).toThrow(/JWT_SECRET/);
    });

    it('refuses a JWT_SECRET short enough to brute force', () => {
      expect(() => parseEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    });

    it('refuses a DATABASE_URL that is not a postgres connection string', () => {
      expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'not-a-url' })).toThrow(/DATABASE_URL/);
    });

    it('refuses a non-numeric PORT', () => {
      expect(() => parseEnv({ ...validEnv, PORT: 'four-thousand' })).toThrow(/PORT/);
    });

    it('refuses an unknown NODE_ENV', () => {
      expect(() => parseEnv({ ...validEnv, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
    });

    it('reports every problem at once rather than one per run', () => {
      expect(() => parseEnv({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
    });
  });
});
