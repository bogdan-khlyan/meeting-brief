import { test } from 'node:test'
import { strict as assert } from 'node:assert'

import { buildApp } from '../src/app.js'
import { settings } from '../src/config.js'
import type { GenerationRequest } from '../src/integrations/deepseek/deepseek.client.js'

const config = settings.parse({ LLM_API_KEY: 'fake' })
const ok = { summary: 'Итоги', tasks: [] }

function post(app: ReturnType<typeof buildApp>, transcript = 'Встреча') {
  return app.inject({
    method: 'POST',
    url: '/api/brief',
    payload: { transcript },
  })
}

test('валидация до вызова модели', async () => {
  let calls = 0
  const app = buildApp(config, {
    generate: async () => {
      calls++
      return ok
    },
  })

  for (const value of ['   ', '', 'x'.repeat(30_001)]) {
    assert.equal((await post(app, value)).statusCode, 400)
  }

  assert.equal(calls, 0)
  assert.deepEqual((await post(app)).json(), ok)
})

test('проверяет ответ и удаляет неподтверждённые атрибуты', async () => {
  const task = { title: 'Проверить', owner: 'Аня', deadline: 'завтра' }
  const generate = async ({ transcript }: GenerationRequest) => ({
    ...ok,
    tasks: [
      {
        ...task,
        evidence: { task: 'проверит', owner: transcript, deadline: transcript },
      },
    ],
  })
  const app = buildApp(config, { generate })

  assert.deepEqual((await post(app, 'Он проверит')).json().tasks, [
    { ...task, owner: null, deadline: null },
  ])
  assert.deepEqual((await post(app, 'Аня проверит завтра')).json().tasks, [task])
})

test('неполный ответ модели возвращает 502', async () => {
  const app = buildApp(config, { generate: async () => ({ summary: '' }) })

  const response = await post(app)

  assert.equal(response.statusCode, 502)
})

test('внутренняя ошибка провайдера не раскрывается клиенту', async () => {
  const app = buildApp(config, {
    generate: async () => {
      throw new Error('secret')
    },
  })

  const response = await post(app)

  assert.equal(response.statusCode, 502)
  assert(!response.body.includes('secret'))
})

test('без ключа генерация недоступна', async () => {
  const app = buildApp(settings.parse({}))

  const response = await post(app)

  assert.equal(response.statusCode, 503)
})

test('превышение таймаута возвращает 504', async () => {
  const slowGenerator = async ({ signal }: GenerationRequest) => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    signal.throwIfAborted()
  }

  const app = buildApp(
    { ...config, LLM_TOTAL_TIMEOUT_MS: 5 },
    { generate: slowGenerator },
  )
  const response = await post(app)

  assert.equal(response.statusCode, 504)
})

test('суточная квота возвращает время до полуночи UTC', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-01T23:59:28.500Z') })
  const app = buildApp({ ...config, DAILY_LIMIT: 1 }, { generate: async () => ok })

  assert.equal((await post(app)).statusCode, 200)
  const response = await post(app)
  assert.equal(response.statusCode, 429)
  assert.equal(response.json().code, 'DAILY_LIMIT_EXCEEDED')
  assert.equal(response.json().retryAfter, 32)
  assert.equal(response.headers['retry-after'], '32')
  t.mock.timers.tick(32_000)
  assert.equal((await post(app)).statusCode, 200)
})

test('шестой запрос за минуту с одного IP возвращает 429', async () => {
  const app = buildApp(config, { generate: async () => ok })

  for (let i = 0; i < 5; i++) {
    assert.equal((await post(app)).statusCode, 200)
  }

  const response = await post(app)
  assert.equal(response.statusCode, 429)
  const { code, retryAfter } = response.json()
  assert.equal(code, 'RATE_LIMIT_EXCEEDED')
  assert.ok(retryAfter > 0 && retryAfter <= 60)
  assert.equal(response.headers['retry-after'], String(retryAfter))
})

test('DeepSeek Chat Completions', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions')

    const body = JSON.parse(String(options.body))
    assert.equal(body.model, 'deepseek-v4-pro')
    assert.equal(body.response_format.type, 'json_object')
    assert.equal(body.thinking.type, 'disabled')
    assert.equal(body.messages[0].role, 'system')
    assert.deepEqual(body.messages[1], { role: 'user', content: 'Встреча' })

    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(ok) } }],
    })
  })

  assert.deepEqual((await post(buildApp(config))).json(), ok)
})

const providerFailures = [
  { name: 'обрыв генерации', reason: 'length', content: JSON.stringify(ok), status: 200 },
  { name: 'пустой ответ', reason: 'stop', content: '', status: 200 },
  { name: 'неверный JSON', reason: 'stop', content: '{', status: 200 },
  { name: 'отказ API', reason: 'stop', content: JSON.stringify(ok), status: 401 },
]

for (const { name, reason, content, status } of providerFailures) {
  test(`DeepSeek: ${name} возвращает 502`, async (t) => {
    const choice = { finish_reason: reason, message: { content } }

    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ choices: [choice] }, { status }),
    )

    const response = await post(buildApp(config))

    assert.equal(response.statusCode, 502)
  })
}

test('ограничение параллельных обращений и освобождение слотов', async () => {
  const gate = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  let count = 0

  const generate = async () => {
    count++

    if (count === 3) {
      started.resolve()
    }

    await gate.promise
    return ok
  }

  const app = buildApp(config, { generate })
  const pending = Promise.all([post(app), post(app), post(app)])
  await started.promise
  const busy = await post(app)
  assert.equal(busy.statusCode, 503)
  assert.equal(busy.json().code, 'SERVICE_BUSY')
  assert.equal(busy.headers['retry-after'], undefined)

  gate.resolve()
  await pending
  assert.equal((await post(app)).statusCode, 200)
})
