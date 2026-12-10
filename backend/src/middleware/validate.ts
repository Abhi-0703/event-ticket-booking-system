import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { ValidationError } from '../errors/validation-error.js';

/**
 * Validates the request body against a schema before the controller runs.
 *
 * On success `req.body` is replaced with the *parsed* value, so handlers receive data
 * that has been trimmed, lower-cased and stripped of unknown keys. That last part
 * matters: a client cannot smuggle `role: "ADMIN"` into a registration by adding it
 * to the payload, because the schema simply drops what it does not declare.
 */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(new ValidationError(result.error));
      return;
    }

    req.body = result.data;
    next();
  };
}

/**
 * Validates the query string and leaves the parsed result on `req.validatedQuery`.
 *
 * Express 5 exposes `req.query` through a getter with no setter, so the parsed value
 * is kept beside it rather than written over it. Handlers read the validated copy,
 * which has real `Date` and `number` values instead of the strings a URL carries.
 */
export function validateQuery(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      next(new ValidationError(result.error));
      return;
    }

    req.validatedQuery = result.data;
    next();
  };
}
