import type { Role, User } from '@prisma/client';

/** A user as the API exposes one. Notably: no password hash. */
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: Date;
}

/**
 * Converts a database row into its public representation.
 *
 * Written as an explicit allow-list rather than by deleting fields: when a column is
 * added to the schema later it stays out of API responses until somebody chooses to
 * add it here. Deleting `passwordHash` from a spread would have the opposite default.
 */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}
