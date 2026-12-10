import type { RequestHandler } from 'express';

import { ForbiddenError, UnauthorizedError } from '../errors/app-error.js';

/**
 * Restricts a route to administrators. Runs after `authenticate`.
 *
 * The distinction matters to the caller: 401 means "log in", 403 means "logged in,
 * but this is not yours to do". Since `authenticate` reads the role from the
 * database, a token claiming ADMIN for a regular user gets 403 here.
 */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user === undefined) {
    next(new UnauthorizedError('You must be logged in to do that.'));
    return;
  }

  if (req.user.role !== 'ADMIN') {
    next(new ForbiddenError('This action is restricted to administrators.'));
    return;
  }

  next();
};
