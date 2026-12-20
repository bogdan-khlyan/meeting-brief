import { setTimeout as sleep } from 'node:timers/promises'

import { AppError } from '../../http/errors.js'
import {
  type DeepSeekClient,
  type GenerationRequest,
  InvalidCompletion,
  TemporaryFailure,
} from '../../integrations/deepseek/deepseek.client.js'
import { promptWithFeedback } from './brief.prompt.js'
import { GenerationQuota } from './brief.quota.js'
import type { Brief } from './brief.schema.js'
import { validateBrief, type ValidationResult } from './brief.validation.js'

export type BriefClient = Pick<DeepSeekClient, 'generate'>

type Options = {
  dailyLimit: number
  maxRetries: number
  attemptTimeoutMs: number
  totalTimeoutMs: number
}

export class BriefService {
  private readonly quota: GenerationQuota

  constructor(
    private readonly client: BriefClient | undefined,
    private readonly options: Options,
  ) {
    this.quota = new GenerationQuota(options.dailyLimit)
  }

  async create(transcript: string): Promise<Brief> {
    const maxAttempts = 1 + this.options.maxRetries
    const deadline = performance.now() + this.options.totalTimeoutMs

    let validationIssues: string[] = []
    let fallbackBrief: Brief | undefined

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const prompt = promptWithFeedback(validationIssues)
      const result = await this.generateOnce(transcript, prompt, deadline, attempt)

      if ('issues' in result) {
        if (result.brief && result.issues.length === 0) {
          return result.brief
        }

        // При повторе модель может переставить задачи. Сохраняем ответ целиком.
        fallbackBrief = result.brief ?? fallbackBrief
        validationIssues = result.issues
        continue
      }

      // При временном сбое повторяем тот же запрос с прежними замечаниями.
      const delayMs = result.retryAfterMs
      if (
        delayMs !== undefined &&
        attempt < maxAttempts &&
        performance.now() + delayMs < deadline
      ) {
        await sleep(delayMs)
        continue
      }

      if (!fallbackBrief) {
        throw result.error
      }
      break
    }

    if (fallbackBrief) {
      return fallbackBrief
    }

    throw new AppError(502, 'Не удалось подтвердить результат по расшифровке.')
  }

  private async generateOnce(
    transcript: string,
    prompt: string,
    deadline: number,
    attempt: number,
  ): Promise<ValidationResult | { error: AppError; retryAfterMs?: number }> {
    const remainingMs = Math.ceil(deadline - performance.now())
    if (remainingMs <= 0) {
      return { error: new AppError(504, 'Обработка заняла слишком много времени.') }
    }

    const signal = AbortSignal.timeout(
      Math.min(remainingMs, this.options.attemptTimeoutMs),
    )

    let response: unknown
    try {
      response = await this.requestBrief({ transcript, prompt, signal })
    } catch (error) {
      if (signal.aborted) {
        return {
          error: new AppError(504, 'Обработка заняла слишком много времени.'),
          retryAfterMs: 0,
        }
      }

      if (error instanceof InvalidCompletion) {
        if (attempt <= this.options.maxRetries) {
          return { issues: [error.message] }
        }

        return {
          error: new AppError(502, 'Модель вернула неполный или некорректный JSON.'),
        }
      }

      if (error instanceof TemporaryFailure) {
        const backoffMs = 500 * 2 ** (attempt - 1) + Math.floor(Math.random() * 100)
        return {
          error: new AppError(502, 'Сервис модели временно недоступен.'),
          retryAfterMs: Math.max(backoffMs, error.retryAfterMs),
        }
      }

      if (error instanceof AppError) {
        return { error }
      }

      return { error: new AppError(502, 'Не удалось получить ответ модели.') }
    }

    return validateBrief(response, transcript)
  }

  private async requestBrief(request: GenerationRequest): Promise<unknown> {
    if (!this.client) {
      throw new AppError(
        503,
        'На сервере не настроен ключ DeepSeek. Попробуйте демопример.',
      )
    }

    this.quota.reserve()

    try {
      const response = await this.client.generate(request)
      request.signal.throwIfAborted()
      return response
    } finally {
      this.quota.release()
    }
  }
}
