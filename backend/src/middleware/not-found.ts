import type { Request, Response } from 'express';

/**
 * Catches any request that matched no route, so an unknown path returns the same
 * error envelope as every other failure rather than Express's default HTML page.
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Cannot ${req.method} ${req.path}`,
    },
  });
}
