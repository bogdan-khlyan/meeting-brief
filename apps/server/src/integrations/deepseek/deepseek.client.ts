import { z } from 'zod'

export type GenerationRequest = {
  transcript: string
  prompt: string
  signal: AbortSignal
}

export class InvalidCompletion extends Error {}

export class TemporaryFailure extends Error {
  constructor(readonly retryAfterMs = 0) {
    super('Временная ошибка провайдера')
  }
}

const CHAT_ENDPOINT = 'https://api.deepseek.com/chat/completions'

const completionSchema = z.object({
  finish_reason: z.literal('stop'),
  message: z.object({ content: z.string().min(1) }),
})

const responseSchema = z.object({
  choices: z.tuple([completionSchema]),
})

function completionRequest(model: string, transcript: string, prompt: string) {
  return {
    model,
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: transcript },
    ],
    thinking: { type: 'disabled' },
    response_format: { type: 'json_object' },
    temperature: 0,
    max_tokens: 4_096,
  }
}

function retryAfterMs(header: string | null): number {
  if (!header) {
    return 0
  }

  if (/^\d+$/.test(header)) {
    return Number(header) * 1000
  }

  return Math.max(0, Date.parse(header) - Date.now()) || 0
}

async function parseCompletion(response: Response): Promise<unknown> {
  if (!response.ok) {
    await response.body?.cancel()

    if (response.status === 429 || response.status >= 500) {
      throw new TemporaryFailure(retryAfterMs(response.headers.get('retry-after')))
    }

    throw new Error(`DeepSeek HTTP ${response.status}`)
  }

  try {
    const result = responseSchema.safeParse(await response.json())

    if (!result.success) {
      throw new InvalidCompletion('Ответ пуст или оборван. Верни краткий полный JSON.')
    }

    return JSON.parse(result.data.choices[0].message.content) as unknown
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new InvalidCompletion('Синтаксическая ошибка JSON. Верни только JSON.')
    }

    throw error
  }
}

export class DeepSeekClient {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async generate({ transcript, prompt, signal }: GenerationRequest): Promise<unknown> {
    const response = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      signal,
      redirect: 'error',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(completionRequest(this.model, transcript, prompt)),
    })

    return parseCompletion(response)
  }
}
