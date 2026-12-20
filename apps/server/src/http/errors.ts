import type { FastifyInstance } from 'fastify'

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message)
  }
}

function publicMessage(status: number): string {
  switch (status) {
    case 429:
      return 'Слишком много запросов. Повторите через минуту.'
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

    return reply.code(status).send({ error: message })
  })
}
