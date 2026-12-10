import type { NextFunction, Request, Response } from 'express';

import { AppError, BadRequestError, PayloadTooLargeError } from '../errors/app-error.js';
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
 * An `AppError` was thrown on purpose and is safe to report. A few errors we did not
 * throw are still expected — a client sending broken JSON, say — and are translated
 * below. Anything left is a bug: it is logged in full and reported as a generic 500,
 * so stack traces, connection strings and internal identifiers never reach a client.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const known = error instanceof AppError ? error : translate(error);

  if (known !== undefined) {
    res.status(known.status).json({
      error: {
        code: known.code,
        message: known.message,
        ...(known instanceof ValidationError ? { details: known.details } : {}),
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

/**
 * Turns errors raised by Express's body parser into our own.
 *
 * Without this they arrive as plain `Error`s and fall through to the 500 branch,
 * telling a client that sent malformed JSON that the *server* broke. The parser
 * identifies them with a `type` property.
 */
function translate(error: unknown): AppError | undefined {
  if (!(error instanceof Error)) return undefined;

  switch ((error as { type?: unknown }).type) {
    case 'entity.parse.failed':
      return new BadRequestError('The request body is not valid JSON.', 'MALFORMED_JSON');
    case 'entity.too.large':
      return new PayloadTooLargeError();
    default:
      return undefined;
  }
}
