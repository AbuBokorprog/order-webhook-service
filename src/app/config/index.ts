import dotenv from 'dotenv'
import path from 'path'
import { z } from 'zod'

dotenv.config({ path: path.join(process.cwd(), '.env'), quiet: true })

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent'])
      .default('info'),
    DATABASE_URL: z.url(),
    WEBHOOK_SECRET: z
      .string()
      .optional()
      .transform(value => value || undefined),
  })
  .refine(env => env.NODE_ENV !== 'production' || env.WEBHOOK_SECRET, {
    path: ['WEBHOOK_SECRET'],
    message: 'is required in production',
  })

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`)
}
const env = parsed.data

export default {
  node_env: env.NODE_ENV,
  port: env.PORT,
  log_level: env.LOG_LEVEL,
  database_url: env.DATABASE_URL,
  // read at request time, so it can be changed in tests
  webhook_secret: env.WEBHOOK_SECRET as string | undefined,
}
