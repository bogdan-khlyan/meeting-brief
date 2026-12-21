import Fastify from 'fastify'
import rateLimit from '@fastify/rate-limit'

import type { Config } from './config.js'
import { AppError, registerErrorHandler } from './http/errors.js'
import { DeepSeekClient } from './integrations/deepseek/deepseek.client.js'
import { registerBriefRoutes } from './modules/brief/brief.routes.js'
import { BriefService, type BriefClient } from './modules/brief/brief.service.js'

function createClient(config: Config): BriefClient | undefined {
  if (config.LLM_API_KEY) {
    return new DeepSeekClient(config.LLM_API_KEY, config.LLM_MODEL)
  }
}

export function buildApp(
  config: Config,
  client: BriefClient | undefined = createClient(config),
) {
  const app = Fastify({
    trustProxy: config.TRUST_PROXY ? (_, hop) => hop === 0 : false,
    bodyLimit: 192_000,
    requestTimeout: 15_000,
  })

  const brief = new BriefService(client, {
    dailyLimit: config.DAILY_LIMIT,
    maxRetries: config.LLM_MAX_RETRIES,
    attemptTimeoutMs: config.LLM_TIMEOUT_MS,
    totalTimeoutMs: config.LLM_TOTAL_TIMEOUT_MS,
  })

  registerErrorHandler(app)
  app.register(rateLimit, {
    global: false,
    errorResponseBuilder: (_, { ttl }) =>
      new AppError(429, 'Слишком много запросов.', {
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: Math.max(1, Math.ceil(ttl / 1000)),
      }),
  })

  app.get('/health', () => ({ ok: true }))
  app.register(async (api) => registerBriefRoutes(api, brief))

  return app
}
