import type { NextFunction, Request, Response } from 'express';

/**
 * The single place where a thrown error becomes an HTTP response.
 *
 * Every failure leaves the API in one shape, so the frontend can branch on
 * `error.code` and display `error.message` without special cases:
 *
 *   { "error": { "code": "EVENT_CODE_TAKEN", "message": "…" } }
 *
 * Phase 2 extends this to recognise the `AppError` hierarchy. Until then any
 * error is an unexpected one: logged in full, reported generically. Internal
 * details must never reach the client.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error('[unhandled error]', error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
    },
  });
}
