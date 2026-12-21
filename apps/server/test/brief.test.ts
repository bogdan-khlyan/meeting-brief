import { test } from 'node:test'
import { strict as assert } from 'node:assert'

import { validateBrief } from '../src/modules/brief/brief.validation.js'
import { GenerationQuota } from '../src/modules/brief/brief.quota.js'

test('Проверка полей независима и не меняет ответ провайдера', () => {
  const task = { title: 'Проверить форму', owner: 'Лена', deadline: 'до среды' }

  const result = validateBrief(
    {
      summary: 'Проверка',
      tasks: [
        {
          ...task,
          evidence: {
            task: 'проверь форму',
            owner: 'Лена, проверь форму',
            deadline: 'проверь форму до среды',
          },
        },
      ],
    },
    'Лена, проверь форму',
  )

  assert.deepEqual(result.brief?.tasks, [{ ...task, deadline: null }])
  assert.equal(task.deadline, 'до среды')
})

test('Отклоняет дополнительные поля и отсутствующий срок вместо null', () => {
  const task = {
    title: 'Проверить форму',
    owner: null,
    evidence: { task: 'Проверить форму', owner: null, deadline: null },
  }

  for (const invalid of [task, { ...task, deadline: null, priority: 1 }]) {
    const result = validateBrief(
      { summary: 'Проверка', tasks: [invalid] },
      'Проверить форму',
    )
    assert.equal(result.brief, undefined)
    assert.ok(result.issues.length)
  }
})

test('освобождение слота не возвращает суточную попытку, новый день UTC сбрасывает лимит', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-01-01T23:59:59Z') })
  const quota = new GenerationQuota(1, 1)

  quota.reserve()
  quota.release()

  assert.throws(() => quota.reserve(), { statusCode: 429 })

  t.mock.timers.tick(1000)
  assert.doesNotThrow(() => quota.reserve())
})

test('короткие цитаты роли и срока подтверждаются внутри или рядом с действием', () => {
  const task = {
    title: 'Проверить текст',
    owner: 'Редактор',
    deadline: 'до среды',
    evidence: {
      task: 'Редактор проверит текст',
      owner: 'Редактор',
      deadline: 'до среды',
    },
  }

  const result = validateBrief(
    { summary: 'Показ в пятницу.', tasks: [task] },
    'Показ в пятницу. Редактор проверит текст до среды.',
  )

  assert.deepEqual(result.issues, [])
  assert.deepEqual(result.brief?.tasks, [
    { title: task.title, owner: 'Редактор', deadline: 'до среды' },
  ])
})

test('часть даты или имени не считается подтверждением', () => {
  const source = 'Иванов проверит текст 15 мая'
  const task = {
    title: 'Проверить текст',
    owner: 'Иван',
    deadline: '5 мая',
    evidence: { task: 'проверит текст', owner: source, deadline: source },
  }

  const result = validateBrief({ summary: 'Проверка', tasks: [task] }, source)

  assert.deepEqual(result.brief?.tasks, [
    { title: task.title, owner: null, deadline: null },
  ])
  assert.equal(result.issues.length, 2)
})

test('срок из соседней реплики нельзя присоединить к действию', () => {
  const task = {
    title: 'Проверить форму',
    owner: null,
    deadline: 'в пятницу',
    evidence: {
      task: 'проверить форму',
      owner: null,
      deadline: 'проверить форму в пятницу',
    },
  }

  const result = validateBrief(
    { summary: 'Обсудили форму и релиз.', tasks: [task] },
    'Нужно проверить форму\nв пятницу выйдет релиз',
  )

  assert.deepEqual(result.brief?.tasks, [
    { title: task.title, owner: null, deadline: null },
  ])
  assert.equal(result.issues.length, 1)
})

test('После удаления неверного срока объединяет дубли и сохраняет исходный индекс ошибки', () => {
  const task = {
    title: 'Подготовить макет',
    owner: 'Аня',
    deadline: null,
    evidence: { task: 'Аня подготовит макет', owner: 'Аня', deadline: null },
  }
  const duplicate = {
    ...task,
    deadline: 'в пятницу',
    evidence: { ...task.evidence, deadline: 'в пятницу' },
  }

  const result = validateBrief(
    { summary: 'Релиз в пятницу.', tasks: [task, duplicate] },
    'Релиз в пятницу. Аня подготовит макет.',
  )

  assert.deepEqual(result.brief?.tasks, [
    { title: task.title, owner: 'Аня', deadline: null },
  ])
  assert.deepEqual(result.issues, [
    'tasks[1].deadline: нет общей цитаты действия и значения в одном предложении',
  ])
})
