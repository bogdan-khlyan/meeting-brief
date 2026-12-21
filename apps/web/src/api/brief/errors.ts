import type { BriefFailure } from './types'

export function parseBriefFailure(response: Response, body: unknown): BriefFailure {
  const payload = body && typeof body === 'object' ? body : {}
  const code = 'code' in payload ? payload.code : undefined
  const message = 'error' in payload ? payload.error : undefined

  if (response.status === 429) {
    const seconds =
      'retryAfter' in payload
        ? payload.retryAfter
        : Number(response.headers.get('Retry-After'))
    if (
      typeof seconds === 'number' &&
      Number.isInteger(seconds) &&
      seconds > 0 &&
      seconds <= 86_400
    ) {
      return {
        kind: code === 'DAILY_LIMIT_EXCEEDED' ? 'daily' : 'minute',
        retryAt: Date.now() + seconds * 1000,
      }
    }
  }

  if (response.status === 503 && code === 'SERVICE_BUSY') {
    return { kind: 'busy' }
  }

  if (response.status === 504) {
    return { kind: 'timeout' }
  }

  return {
    kind: 'technical',
    message:
      typeof message === 'string' && message.trim()
        ? message
        : 'Сервис временно недоступен.',
  }
}
