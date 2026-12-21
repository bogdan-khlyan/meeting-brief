import { AppError } from '../../http/errors.js'

export class GenerationQuota {
  private currentDay = ''
  private dailyAttempts = 0
  private activeRequests = 0

  constructor(
    private readonly dailyLimit: number,
    private readonly concurrencyLimit = 3,
  ) {}

  reserve(): void {
    const now = new Date()
    const today = now.toISOString().slice(0, 10)

    if (this.currentDay !== today) {
      this.currentDay = today
      this.dailyAttempts = 0
    }

    if (this.dailyAttempts >= this.dailyLimit) {
      const resetAt = new Date(now).setUTCHours(24, 0, 0, 0)
      throw new AppError(429, 'Дневной лимит исчерпан.', {
        code: 'DAILY_LIMIT_EXCEEDED',
        retryAfter: Math.ceil((resetAt - now.getTime()) / 1000),
      })
    }

    if (this.activeRequests >= this.concurrencyLimit) {
      throw new AppError(503, 'Сервис занят. Повторите чуть позже.', {
        code: 'SERVICE_BUSY',
      })
    }

    // Провайдер может списать токены даже при ошибке запроса.
    this.dailyAttempts++
    this.activeRequests++
  }

  release(): void {
    this.activeRequests--
  }
}
