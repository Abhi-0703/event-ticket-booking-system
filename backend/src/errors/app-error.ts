/**
 * Errors the application throws on purpose.
 *
 * A service says what went wrong in domain terms — "this event code is taken" —
 * and the error carries the HTTP status and a stable machine-readable code with it.
 * The error middleware is then the only place that knows about HTTP responses, and
 * services stay free of `req` and `res`.
 *
 * Anything thrown that is *not* an AppError is by definition unexpected: the
 * middleware logs it and returns a generic 500, so internal details never leak.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** 400 — the request was understood but is not valid. */
export class BadRequestError extends AppError {
  constructor(message: string, code = 'BAD_REQUEST') {
    super(400, code, message);
  }
}

/** 401 — the caller is not authenticated, or the token is unusable. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required.', code = 'UNAUTHORIZED') {
    super(401, code, message);
  }
}

/** 403 — authenticated, but not allowed to do this. */
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do that.', code = 'FORBIDDEN') {
    super(403, code, message);
  }
}

/** 404 — no such resource. */
export class NotFoundError extends AppError {
  constructor(message: string, code = 'NOT_FOUND') {
    super(404, code, message);
  }
}

/** 413 — the request body is larger than the server accepts. */
export class PayloadTooLargeError extends AppError {
  constructor(message = 'The request body is too large.', code = 'PAYLOAD_TOO_LARGE') {
    super(413, code, message);
  }
}

/** 409 — the request conflicts with the current state, e.g. a duplicate key. */
export class ConflictError extends AppError {
  constructor(message: string, code = 'CONFLICT') {
    super(409, code, message);
  }
}
