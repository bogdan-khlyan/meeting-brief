import { z } from 'zod'

export const settings = z.object({
  LLM_PROVIDER: z.literal('deepseek').default('deepseek'),
  LLM_MODEL: z.string().trim().min(1).default('deepseek-v4-pro'),
  LLM_API_KEY: z.string().trim().optional(),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(2).default(2),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().max(45_000).default(20_000),
  LLM_TOTAL_TIMEOUT_MS: z.coerce.number().int().positive().max(45_000).default(45_000),
  DAILY_LIMIT: z.coerce.number().int().positive().default(100),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('127.0.0.1'),
})

export type Config = z.infer<typeof settings>
