import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../errors/app-error.js';
import { ValidationError } from '../errors/validation-error.js';

/**
 * The single place where a thrown error becomes an HTTP response.
 *
 * Every failure leaves the API in one shape, so the frontend can branch on
 * `error.code` and display `error.message` without special cases:
 *
 *   { "error": { "code": "EVENT_CODE_TAKEN", "message": "…" } }
 *
 * Validation failures add `error.details`, listing every offending field so a form
 * can show its messages inline.
 *
 * An `AppError` was thrown on purpose and is safe to report. Anything else is a bug:
 * it is logged in full and reported as a generic 500, so stack traces, SQL and
 * internal identifiers never reach the client.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error instanceof ValidationError ? { details: error.details } : {}),
      },
    });
    return;
  }

  console.error('[unhandled error]', error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
    },
  });
}
