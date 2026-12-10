import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { loadEnv } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { bookingsRouter } from './routes/bookings.js';
import { eventsRouter } from './routes/events.js';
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
  const env = loadEnv();
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/bookings', bookingsRouter);

  // Terminal middleware — order matters: unmatched routes first, then the
  // single place where every error becomes an HTTP response.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
