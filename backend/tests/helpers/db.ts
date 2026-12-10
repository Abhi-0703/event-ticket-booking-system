import { prisma } from '../../src/lib/prisma.js';

/**
 * Empties every table in the test database.
 *
 * Tests call this in `beforeEach`: explicit, repeatable state beats shared fixtures,
 * and a failing test can never poison the one after it.
 *
 * Table names are read from the catalogue rather than hard-coded, so the helper keeps
 * working as the schema grows. `_prisma_migrations` is excluded — wiping it would make
 * the migration state look unapplied.
 */
export async function resetDb(): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  `;

  if (tables.length === 0) return;

  const quoted = tables.map(({ tablename }) => `"public"."${tablename}"`).join(', ');

  // One statement for all tables: CASCADE settles foreign keys regardless of order.
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${quoted} RESTART IDENTITY CASCADE`);
}
