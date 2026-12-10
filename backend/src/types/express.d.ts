import type { PublicUser } from '../mappers/user.js';

/**
 * Adds the authenticated caller to Express's Request type.
 *
 * Deliberately a PublicUser rather than the database row: a handler that echoes
 * `req.user` cannot leak a password hash, because the hash is not there to leak.
 */
declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware; absent on unauthenticated routes. */
      user?: PublicUser;

      /**
       * Set by the `validateQuery` middleware. Express 5 makes `req.query` a getter
       * with no setter, so the parsed query lives here instead.
       */
      validatedQuery?: unknown;
    }
  }
}

export {};
