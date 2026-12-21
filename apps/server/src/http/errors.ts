import type { FastifyInstance } from 'fastify'

type ErrorDetails =
  | { code: 'RATE_LIMIT_EXCEEDED' | 'DAILY_LIMIT_EXCEEDED'; retryAfter: number }
  | { code: 'SERVICE_BUSY' }

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly details?: ErrorDetails,
  ) {
    super(message)
  }
}

function publicMessage(status: number): string {
  switch (status) {
    case 413:
      return 'Текст слишком большой.'
    default:
      return status >= 500 ? 'Ошибка сервера.' : 'Проверьте формат запроса.'
  }
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: Error & { statusCode?: number }, _, reply) => {
    const status = error.statusCode ?? 500
    const message = error instanceof AppError ? error.message : publicMessage(status)

    const details = error instanceof AppError ? error.details : undefined

    if (details && 'retryAfter' in details) {
      reply.header('Retry-After', details.retryAfter)
    }

    return reply.code(status).send({ error: message, ...details })
  })
}
