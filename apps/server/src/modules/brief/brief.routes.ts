import type { FastifyInstance } from 'fastify'

import { createBriefBody, MAX_TRANSCRIPT_LENGTH } from './brief.schema.js'
import { AppError } from '../../http/errors.js'
import type { BriefService } from './brief.service.js'

const rateLimit = { max: 5, timeWindow: '1 minute' }

export function registerBriefRoutes(app: FastifyInstance, service: BriefService) {
  app.post('/api/brief', { config: { rateLimit } }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')

    const body = createBriefBody.safeParse(request.body)

    if (!body.success) {
      const limit = MAX_TRANSCRIPT_LENGTH.toLocaleString('ru-RU')
      throw new AppError(400, `Введите от 1 до ${limit} символов.`)
    }

    return service.create(body.data.transcript)
  })
}
