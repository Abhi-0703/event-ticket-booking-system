import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { healthRouter } from './routes/health.js';
import { notFoundHandler } from './middleware/not-found.js';
import { errorHandler } from './middleware/error-handler.js';

/**
 * Builds the Express application.
 *
 * Deliberately separate from `server.ts`: the factory never binds a port, so tests
 * can drive the real app through Supertest without a live socket, and every test
 * gets an independent instance.
 */
export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', healthRouter);

  // Terminal middleware — order matters: unmatched routes first, then the
  // single place where every error becomes an HTTP response.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
