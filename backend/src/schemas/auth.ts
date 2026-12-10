import { z } from 'zod';

/**
 * Request shapes for the auth endpoints.
 *
 * Emails are trimmed and lower-cased before validation, so `Ada@Example.COM` and
 * `ada@example.com` are the same account — capitalisation must not be a way to
 * register twice or to miss an existing login.
 */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'));

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100, 'Name is too long.'),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    // bcrypt silently truncates beyond 72 bytes; refusing longer input is honest.
    .max(72, 'Password must be at most 72 characters.'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
