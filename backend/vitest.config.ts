import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Explicit imports over globals — a reader can always see where `describe` comes from.
    globals: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      // Wiring and entrypoints carry no business logic worth covering.
      exclude: ['src/server.ts', 'src/**/*.d.ts'],
    },
  },
});
