import { test, expect } from '@playwright/test'

for (const width of [1440, 390]) {
  test(`Демопример ${width}`, async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')

    const submit = page.getByRole('button', { name: 'Сформировать итоги' })
    await expect(submit).toBeDisabled()
    await page.getByRole('textbox').fill('   ')
    await expect(submit).toBeDisabled()

    await page.getByText('Очистить').click()
    await page.getByRole('button', { name: 'Пример встречи' }).click()
    await submit.click()
    await expect(page.getByRole('listitem')).toHaveCount(3)

    await page.getByText('Копировать').first().click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('24 мая')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}

test('Повтор после ошибки без потери текста', async ({ page }) => {
  await page.goto('/')

  let retry = false

  await page.route('**/api/brief', (route) =>
    retry
      ? route.fulfill({ json: { summary: 'Обсудили отчёт.', tasks: [] } })
      : route.fulfill({ status: 502, json: { error: 'Ошибка модели' } }),
  )

  await page.getByRole('textbox').fill('Обсудили отчёт')
  await page.getByText('Сформировать итоги', { exact: true }).click()
  await expect(page.getByText('Ошибка модели')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveValue('Обсудили отчёт')

  retry = true
  await page.getByText('Повторить').click()
  await expect(page.getByText('Задачи не обсуждались.')).toBeVisible()
})

test('Лимит, ожидание ответа и сброс результата после правки', async ({ page }) => {
  const response = Promise.withResolvers<void>()

  await page.route('**/api/brief', async (route) => {
    await response.promise
    await route.fulfill({ json: { summary: 'Результат проверки', tasks: [] } })
  })
  await page.goto('/')

  const editor = page.getByRole('textbox')
  await editor.fill('я'.repeat(30_001))
  await expect(page.getByRole('button', { name: 'Сформировать итоги' })).toBeDisabled()

  await editor.fill('Текст встречи')
  await editor.press('Control+Enter')
  await expect(page.getByText('Анализируем встречу')).toBeVisible()
  await expect(editor).not.toBeEditable()

  response.resolve()
  await expect(page.getByText('Результат проверки')).toBeVisible()

  await editor.fill('Новая встреча')
  await expect(page.getByText('Здесь появятся итоги')).toBeVisible()
  await expect(page.getByText('Результат проверки')).toHaveCount(0)
})

test('Прокси отклоняет запрос без X-Brief', async ({ request }) => {
  const response = await request.post('/api/brief', {
    data: { transcript: '' },
  })

  expect(response.status()).toBe(403)
})

test('Прокси возвращает ошибку валидации Fastify без кеширования', async ({
  request,
}) => {
  const response = await request.post('/api/brief', {
    headers: { 'X-Brief': '1' },
    data: { transcript: '   ' },
  })

  expect(response.status()).toBe(400)
  expect(response.headers()['cache-control']).toBe('no-store')
  expect(await response.json()).toMatchObject({ error: expect.any(String) })
})

test('Некорректный формат задачи не ломает редактор', async ({ page }) => {
  await page.route('**/api/brief', (route) =>
    route.fulfill({
      json: {
        summary: 'Итоги',
        tasks: [{ title: 'Проверить форму', owner: 42, deadline: null }],
      },
    }),
  )
  await page.goto('/')

  const editor = page.getByRole('textbox')
  await editor.fill('Проверить форму')
  await page.getByRole('button', { name: 'Сформировать итоги' }).click()

  await expect(page.getByText('Сервис вернул некорректный результат.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible()
  await expect(editor).toHaveValue('Проверить форму')
})

test.describe('На телефоне', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 } })

  test('длинный текст, повторный просмотр и правка без повторной генерации', async ({
    page,
  }) => {
    const text = 'Лена проверит текст. '.repeat(500)
    let calls = 0
    await page.route('**/api/brief', (route) => {
      calls++
      return route.fulfill({ json: { summary: 'Обсудили текст', tasks: [] } })
    })
    await page.goto('/')
    const editor = page.getByRole('textbox')
    await expect(editor).toHaveAttribute(
      'placeholder',
      'Вставьте или введите текст встречи…',
    )
    await editor.tap()
    await expect(editor).toBeFocused()
    await page.keyboard.insertText(text)
    await expect(editor).toHaveValue(text)
    await expect(page.getByText('10 500 / 30 000')).toBeInViewport()
    await page.getByText('Сформировать итоги', { exact: true }).tap()
    await expect(page.getByText('Обсудили текст')).toBeInViewport()
    await expect(editor).toBeHidden()
    const source = page.getByRole('button', { name: 'Расшифровка' })
    await source.tap()
    await expect(editor).toHaveValue(text)
    await page.getByText('Показать итоги').tap()
    await expect(page.getByText('Обсудили текст')).toBeInViewport()
    await source.tap()
    await editor.fill('Новая встреча')
    await expect(page.getByText('Обсудили текст')).toHaveCount(0)
    expect(calls).toBe(1)
  })

  test('без доступа к буферу можно ввести текст и повторить запрос', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
    })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Вставить из буфера' })).toHaveCount(0)
    await page.getByRole('textbox').fill('Отчёт за неделю')
    let retry = false
    await page.route('**/api/brief', (route) =>
      retry
        ? route.fulfill({ json: { summary: 'Отчёт готов', tasks: [] } })
        : route.fulfill({ status: 502, json: { error: 'Временная ошибка' } }),
    )
    await page.getByText('Сформировать итоги', { exact: true }).tap()
    await expect(page.getByText('Временная ошибка')).toBeInViewport()
    retry = true
    await page.getByText('Повторить').tap()
    await expect(page.getByText('Отчёт готов')).toBeInViewport()
  })

  test('на узком экране помещаются справка и длинные задачи', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Как это работает' }).tap()
    await expect(page.getByRole('dialog')).toBeInViewport()
    await page.getByRole('button', { name: 'Закрыть' }).tap()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    const task = {
      title: 'Т'.repeat(300),
      owner: 'И'.repeat(120),
      deadline: 'Д'.repeat(120),
    }
    await page.route('**/api/brief', (route) =>
      route.fulfill({ json: { summary: 'Решения', tasks: Array(10).fill(task) } }),
    )
    await page.getByRole('textbox').fill('Текст встречи')
    await page.getByText('Сформировать итоги', { exact: true }).tap()
    const last = page.getByRole('listitem').last()
    await last.scrollIntoViewIfNeeded()
    await expect(page.getByRole('button', { name: 'Расшифровка' })).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    expect(await last.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(
      await last.evaluate((el) => el.clientWidth),
    )
  })
})
