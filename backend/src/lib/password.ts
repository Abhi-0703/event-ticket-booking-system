import bcrypt from 'bcryptjs';

/**
 * Password hashing.
 *
 * bcrypt salts each hash automatically, so identical passwords produce different
 * stored values and a leaked database cannot be attacked with a rainbow table.
 *
 * Cost 10 is the usual balance: slow enough to make brute force expensive, fast
 * enough that logging in does not feel sluggish.
 */
const COST = 10;

export async function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, COST);
}

/**
 * Checks a password against a stored hash.
 *
 * Returns false rather than throwing when the stored hash is malformed — a corrupted
 * row should fail the login, not crash the request with a 500.
 */
export async function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plaintext, hash);
  } catch {
    return false;
  }
}
