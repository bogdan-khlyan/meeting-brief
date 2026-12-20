import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { buildApp } from '../src/app.js'
import { settings } from '../src/config.js'

const config = settings.parse({ LLM_API_KEY: 'test' })
const transcript = 'Релиз в пятницу. Аня подготовит макет, Борис проверит форму.'
const task = {
  title: 'Подготовить макет',
  owner: 'Аня',
  deadline: null,
  evidence: {
    task: 'подготовит макет',
    owner: 'Аня подготовит макет',
    deadline: null,
  },
}

const valid = { summary: 'Релиз в пятницу.', tasks: [task] }
const incorrect = {
  ...task,
  deadline: 'в пятницу',
  evidence: { ...task.evidence, deadline: 'Релиз в пятницу. Аня подготовит макет' },
}

function request(app: ReturnType<typeof buildApp>) {
  return app.inject({ method: 'POST', url: '/api/brief', payload: { transcript } })
}

function completion(content: string) {
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }] })
}

test('повтор передаёт ошибку срока, сохраняет исходный ввод и скрывает цитаты', async (t) => {
  const requests: string[][] = []
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const { messages } = JSON.parse(String(options.body))
    requests.push(messages.map((message: { content: string }) => message.content))
    const tasks = requests.length === 1 ? [incorrect] : [task]
    return completion(JSON.stringify({ ...valid, tasks }))
  })

  const response = await request(buildApp(config))
  assert.equal(response.statusCode, 200)
  assert.equal(requests.length, 2)
  assert.match(requests[1]?.[0] ?? '', /tasks\[0\]\.deadline/)
  assert.equal(requests[1]?.[1], transcript)
  assert.deepEqual(response.json().tasks, [
    { title: task.title, owner: 'Аня', deadline: null },
  ])
})

test('ошибки JSON и схемы исправляются за три обращения', async (t) => {
  const responses = [
    '{',
    JSON.stringify({ summary: ' ', tasks: [] }),
    JSON.stringify(valid),
  ]
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    completion(responses.shift() ?? ''),
  )

  const response = await request(buildApp(config))
  assert.equal(response.statusCode, 200)
  assert.equal(mock.mock.callCount(), 3)
})

test('после трёх ошибок остаются подтверждённые поля, без дублей и выдуманных задач', async () => {
  let calls = 0
  const unsupported = {
    ...task,
    evidence: { ...task.evidence, task: 'позвонить клиенту' },
  }
  const app = buildApp(config, {
    generate: async () => {
      calls++
      return { ...valid, tasks: [incorrect, incorrect, unsupported] }
    },
  })

  const response = await request(app)
  assert.equal(calls, 3)
  assert.deepEqual(response.json().tasks, [
    { title: task.title, owner: 'Аня', deadline: null },
  ])
})

test('если все цитаты выдуманы, сервер не сообщает об отсутствии задач', async () => {
  const app = buildApp(config, {
    generate: async () => ({
      ...valid,
      tasks: [{ ...task, evidence: { ...task.evidence, task: 'заказать билеты' } }],
    }),
  })

  assert.equal((await request(app)).statusCode, 502)
})

test('каждый повтор списывает попытку, исчерпание квоты блокирует продолжение', async () => {
  let calls = 0
  const app = buildApp(
    { ...config, DAILY_LIMIT: 2 },
    {
      generate: async () => {
        calls++
        return {}
      },
    },
  )

  assert.equal((await request(app)).statusCode, 429)
  assert.equal(calls, 2)
})

for (const status of [401, 402, 403]) {
  test(`DeepSeek HTTP ${status} не вызывает повтор`, async (t) => {
    const mock = t.mock.method(
      globalThis,
      'fetch',
      async () => new Response(null, { status }),
    )

    assert.equal((await request(buildApp(config))).statusCode, 502)
    assert.equal(mock.mock.callCount(), 1)
  })
}

test('429 и 503 приводят к повторам с нарастающей задержкой', async (t) => {
  const times: number[] = []
  t.mock.method(globalThis, 'fetch', async () => {
    times.push(performance.now())
    if (times.length === 3) {
      return completion(JSON.stringify(valid))
    }

    return new Response(null, { status: times.length === 1 ? 429 : 503 })
  })

  assert.equal((await request(buildApp(config))).statusCode, 200)
  assert.equal(times.length, 3)
  const [first = 0, second = 0, third = 0] = times
  assert.ok(second - first >= 490)
  assert.ok(third - second >= 990)
})

test('не ждёт Retry-After за пределами общего таймаута', async (t) => {
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(null, {
        status: 429,
        headers: { 'Retry-After': '60' },
      }),
  )

  assert.equal((await request(buildApp(config))).statusCode, 502)
  assert.equal(mock.mock.callCount(), 1)
})

test('после таймаута одной попытки доступна следующая', async () => {
  let calls = 0
  const app = buildApp(
    { ...config, LLM_TIMEOUT_MS: 5 },
    {
      generate: async () => {
        calls++
        if (calls === 1) {
          await new Promise((resolve) => setTimeout(resolve, 20))
        }
        return valid
      },
    },
  )

  assert.equal((await request(app)).statusCode, 200)
  assert.equal(calls, 2)
})

test('нулевой лимит отключает повторы, при ошибке остаётся проверенная часть', async () => {
  let calls = 0
  const app = buildApp(
    { ...config, LLM_MAX_RETRIES: 0 },
    {
      generate: async () => {
        calls++
        return { ...valid, tasks: [incorrect] }
      },
    },
  )

  const response = await request(app)

  assert.equal(calls, 1)
  assert.equal(response.json().tasks[0].deadline, null)
})

test('пустой список задач принимается сразу', async () => {
  let calls = 0
  const app = buildApp(config, {
    generate: async () => {
      calls++
      return { ...valid, tasks: [] }
    },
  })

  const response = await request(app)

  assert.equal(calls, 1)
  assert.deepEqual(response.json().tasks, [])
})

test('последующая ошибка API не стирает проверенную часть первого ответа', async () => {
  let calls = 0

  const app = buildApp(config, {
    generate: async () => {
      calls++

      if (calls === 1) {
        return { ...valid, tasks: [incorrect] }
      }

      throw new Error('Ошибка API')
    },
  })

  const response = await request(app)

  assert.equal(calls, 2)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json().tasks, [
    { title: task.title, owner: 'Аня', deadline: null },
  ])
})

test('лимит ожидания всей операции ограничивает первую попытку и исключает повтор', async () => {
  let calls = 0
  const app = buildApp(
    { ...config, LLM_TIMEOUT_MS: 1000, LLM_TOTAL_TIMEOUT_MS: 10 },
    {
      generate: async () => {
        calls++
        await new Promise((resolve) => setTimeout(resolve, 30))
        return valid
      },
    },
  )

  const response = await request(app)

  assert.equal(response.statusCode, 504)
  assert.equal(calls, 1)
})

test('ошибки всех трёх попыток освобождают слоты для следующего запроса', async (t) => {
  const responses = ['{', '{', '{', JSON.stringify(valid)]
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    completion(responses.shift() ?? ''),
  )
  const app = buildApp(config)

  const failed = await request(app)
  assert.equal(failed.statusCode, 502)
  assert.equal(mock.mock.callCount(), 3)

  const next = await request(app)
  assert.equal(next.statusCode, 200)
  assert.equal(mock.mock.callCount(), 4)
})

test('временная ошибка не стирает замечания к предыдущему ответу', async (t) => {
  const prompts: string[] = []

  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const { messages } = JSON.parse(String(options.body))
    prompts.push(messages[0].content)

    if (prompts.length === 1) {
      return completion(JSON.stringify({ ...valid, tasks: [incorrect] }))
    }

    if (prompts.length === 2) {
      return new Response(null, { status: 503 })
    }

    return completion(JSON.stringify(valid))
  })

  const response = await request(buildApp(config))

  assert.equal(response.statusCode, 200)
  assert.equal(prompts.length, 3)
  assert.match(prompts[1] ?? '', /tasks\[0\]\.deadline/)
  assert.equal(prompts[2], prompts[1])
})

test('если квоты на исправление нет, возвращает задачу без выдуманного срока', async () => {
  let calls = 0
  const app = buildApp(
    { ...config, DAILY_LIMIT: 1 },
    {
      generate: async () => {
        calls++
        return { ...valid, tasks: [incorrect] }
      },
    },
  )

  const response = await request(app)

  assert.equal(calls, 1)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json().tasks, [
    { title: task.title, owner: 'Аня', deadline: null },
  ])
})
