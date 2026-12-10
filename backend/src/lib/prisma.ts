import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { loadEnv } from '../config/env.js';

/**
 * The application's single Prisma client.
 *
 * Prisma 7 reaches the database through a driver adapter rather than a URL baked
 * into the schema, so the connection string comes from the validated environment.
 * One client per process means one connection pool — creating them per request
 * would exhaust Postgres connections under load.
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadEnv().DATABASE_URL }),
});

/** Transaction-aware client: either the root client or a transaction handle. */
export type PrismaTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
