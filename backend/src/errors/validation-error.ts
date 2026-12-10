import type { ZodError } from 'zod';

import { BadRequestError } from './app-error.js';

/** One invalid field, in the shape a form needs to show the message beside the input. */
export interface FieldError {
  field: string;
  message: string;
}

/**
 * A request that failed schema validation.
 *
 * Carries every offending field rather than only the first, so a form can highlight
 * all of its problems in one round trip instead of one per submission.
 */
export class ValidationError extends BadRequestError {
  readonly details: FieldError[];

  constructor(error: ZodError) {
    super('Some of the information you provided is not valid.', 'VALIDATION_ERROR');

    this.details = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  }
}
