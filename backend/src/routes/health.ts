import { Router } from 'express';

export const healthRouter = Router();

/** Liveness probe. Intentionally unauthenticated and free of database access. */
healthRouter.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});
