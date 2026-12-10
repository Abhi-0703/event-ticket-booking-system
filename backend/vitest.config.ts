import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'vitest/config';

// Loaded here, in the config process, and handed to the workers through `test.env`
// below. The suite therefore always talks to the test database, whatever the
// developer's own .env happens to say.
const { parsed: testEnv } = loadDotenv({ path: '.env.test', quiet: true });

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Explicit imports over globals — a reader can always see where `describe` comes from.
    globals: false,
    env: testEnv ?? {},
    // Test files run one at a time. Vitest parallelises files across workers by
    // default, but they all share one Postgres database, so one file's resetDb()
    // truncates tables out from under a test running in another. The alternative —
    // a schema per worker — is not worth the machinery for a suite this size.
    fileParallelism: false,
    // Applies migrations to the test database once, before any test file runs.
    globalSetup: ['tests/setup/global-setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      // Wiring and entrypoints carry no business logic worth covering.
      exclude: ['src/server.ts', 'src/**/*.d.ts'],
    },
  },
});
