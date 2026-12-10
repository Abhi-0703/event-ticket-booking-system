import type { PrismaClient, User } from '@prisma/client';

import { prisma } from '../lib/prisma.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { signToken } from '../lib/jwt.js';
import { isUniqueConstraintViolation } from '../lib/prisma-errors.js';
import { ConflictError, UnauthorizedError } from '../errors/app-error.js';
import { toPublicUser, type PublicUser } from '../mappers/user.js';
import type { LoginInput, RegisterInput } from '../schemas/auth.js';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/**
 * Registration and login.
 *
 * Knows nothing about Express: it takes validated input and returns plain data or
 * throws an AppError. That is what makes these rules testable without HTTP, and it
 * keeps the controller down to translating between the two.
 */
export class AuthService {
  constructor(private readonly db: PrismaClient = prisma) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    // Checked up front so a duplicate gets a clear message rather than a raw
    // constraint violation. The unique index below is the real guarantee.
    const existing = await this.db.user.findUnique({ where: { email: input.email } });

    if (existing) {
      throw emailTaken();
    }

    try {
      const user = await this.db.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: await hashPassword(input.password),
          // Never taken from input. Administrators are created by the seed script,
          // so there is no public path to elevated privileges.
          role: 'USER',
        },
      });

      return this.authenticated(user);
    } catch (error) {
      // Two simultaneous registrations can both pass the check above; the database
      // rejects the loser, and it deserves the same message as any other duplicate.
      if (isUniqueConstraintViolation(error, 'email')) {
        throw emailTaken();
      }

      throw error;
    }
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.db.user.findUnique({ where: { email: input.email } });

    // One failure for both "no such account" and "wrong password", so the response
    // cannot be used to discover which emails are registered.
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedError('Email or password is incorrect.', 'INVALID_CREDENTIALS');
    }

    return this.authenticated(user);
  }

  private authenticated(user: User): AuthResult {
    return {
      token: signToken({ sub: user.id, role: user.role }),
      user: toPublicUser(user),
    };
  }
}

function emailTaken(): ConflictError {
  return new ConflictError('An account with this email already exists.', 'EMAIL_TAKEN');
}
