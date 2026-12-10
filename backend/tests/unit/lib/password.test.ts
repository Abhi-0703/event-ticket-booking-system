import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from '../../../src/lib/password.js';

describe('hashPassword', () => {
  it('never stores the password as given', async () => {
    const hash = await hashPassword('correct horse battery staple');

    expect(hash).not.toBe('correct horse battery staple');
    expect(hash).not.toContain('correct horse');
  });

  it('salts, so the same password hashes differently every time', async () => {
    const [first, second] = await Promise.all([hashPassword('same-password'), hashPassword('same-password')]);

    expect(first).not.toBe(second);
  });
});

describe('verifyPassword', () => {
  it('accepts the password that produced the hash', async () => {
    const hash = await hashPassword('correct horse battery staple');

    await expect(verifyPassword('correct horse battery staple', hash)).resolves.toBe(true);
  });

  it('rejects any other password', async () => {
    const hash = await hashPassword('correct horse battery staple');

    await expect(verifyPassword('wrong password', hash)).resolves.toBe(false);
  });

  it('is case sensitive', async () => {
    const hash = await hashPassword('CaseSensitive');

    await expect(verifyPassword('casesensitive', hash)).resolves.toBe(false);
  });

  it('returns false rather than throwing when the stored hash is malformed', async () => {
    // Guards the Phase 1 factory placeholder, and any corrupted row, from
    // turning a failed login into a 500.
    await expect(verifyPassword('anything', 'placeholder-hash')).resolves.toBe(false);
  });
});
