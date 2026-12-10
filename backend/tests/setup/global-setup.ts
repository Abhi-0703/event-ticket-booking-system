import { execFileSync } from 'node:child_process';
import { config as loadDotenv } from 'dotenv';

/**
 * Runs once, before the whole suite.
 *
 * Brings the test database up to the current schema so individual tests never have
 * to think about migrations. `migrate deploy` is deliberate: it applies committed
 * migrations without ever prompting or generating new ones.
 */
export default function setup(): void {
  const { parsed } = loadDotenv({ path: '.env.test', quiet: true });
  const databaseUrl = parsed?.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('.env.test must define DATABASE_URL before the test suite can run.');
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
