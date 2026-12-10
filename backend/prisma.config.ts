import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/**
 * Prisma CLI configuration.
 *
 * As of Prisma 7 the connection URL no longer lives in schema.prisma: the CLI reads
 * it from here, and the runtime client gets it through a driver adapter
 * (see src/lib/prisma.ts).
 *
 * Commands that must run against the test database pass DATABASE_URL explicitly —
 * the suite's global setup does exactly that.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: env('DATABASE_URL'),
  },
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
});
