import { z } from 'zod';

/**
 * Environment configuration.
 *
 * Every variable the application needs is declared once, here. Parsing happens at
 * boot so a missing or malformed value stops the process immediately with a message
 * naming the offender, rather than surfacing later as `undefined` somewhere deep in
 * a request handler.
 */
const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .refine((value) => /^postgres(ql)?:\/\//.test(value), {
      message: 'must be a postgres:// or postgresql:// connection string',
    }),

  // Long enough that brute-forcing a signing key is not the weak link.
  JWT_SECRET: z.string().min(16, 'must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),

  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  /** Origin allowed by CORS — the Vite dev server in local development. */
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates a raw environment. Pure, so it can be tested without touching `process.env`.
 *
 * @throws Error listing every problem found, not just the first.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  return result.data;
}

let cached: Env | undefined;

/**
 * The validated environment, parsed once on first use.
 *
 * Called during application start-up, so an invalid environment fails the boot
 * rather than an individual request.
 */
export function loadEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
