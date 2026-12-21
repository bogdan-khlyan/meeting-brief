import { expect, test } from '@playwright/test'

const transcript = 'Лена подготовит материалы.'

test('Минутный лимит действует для обеих кнопок и клавиатуры даже после правки', async ({
  page,
}) => {
  await page.clock.install()
  const requests: string[] = []
  await page.route('**/api/brief', (route) => {
    requests.push(route.request().postDataJSON().transcript)
    if (requests.length === 1) {
      return route.fulfill({
        status: 429,
        json: { code: 'RATE_LIMIT_EXCEEDED', retryAfter: 42 },
      })
    }
    return route.fulfill({ json: { summary: 'Итоги после повтора', tasks: [] } })
  })

  await page.goto('/')
  const editor = page.getByRole('textbox')
  await editor.fill(transcript)
  await page.getByRole('button', { name: 'Сформировать итоги' }).click()
  await expect(page.getByText('Слишком много запросов')).toBeVisible()

  const buttons = page.getByRole('button', { name: /Повторить через 00:/ })
  await expect(buttons).toHaveCount(2)
  await expect(buttons.first()).toBeDisabled()
  await expect(buttons.last()).toBeDisabled()

  const edited = `${transcript} Срок — среда.`
  await editor.fill(edited)
  await editor.press('Control+Enter')
  await page.clock.fastForward(10_000)
  await expect(buttons.first()).toHaveText(/00:3[12]/)
  await page.clock.fastForward(35_000)
  await expect(page.getByText('Можно попробовать снова')).toBeVisible()
  expect(requests).toEqual([transcript])

  await page.getByRole('button', { name: 'Повторить', exact: true }).click()
  await expect(page.getByText('Итоги после повтора')).toBeVisible()
  expect(requests).toEqual([transcript, edited])
})

test.describe('Дневная квота на телефоне', () => {
  test.use({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    timezoneId: 'Asia/Tokyo',
  })

  test('показывает локальное время, даёт посмотреть пример и сохраняет черновик', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-03-01T22:00:00Z') })
    let requests = 0
    await page.route('**/api/brief', (route) => {
      requests++
      return route.fulfill({
        status: 429,
        json: { code: 'DAILY_LIMIT_EXCEEDED', retryAfter: 7200 },
      })
    })
    await page.goto('/')
    const editor = page.getByRole('textbox')
    await editor.fill(transcript)
    await page.getByRole('button', { name: 'Сформировать итоги' }).tap()
    await expect(page.getByText(/2 марта в 09:00 по вашему времени/)).toBeVisible()
    await expect(page.getByRole('button', { name: /Повторить/ })).toHaveCount(0)
    const preview = page.getByRole('button', { name: 'Посмотреть демопример' })
    await expect(preview).toBeInViewport({ ratio: 1 })
    await preview.tap()
    await expect(page.getByRole('listitem')).toHaveCount(3)
    await page.getByRole('button', { name: 'Назад' }).tap()
    await expect(page.getByText('Дневной лимит исчерпан')).toBeVisible()
    await page.getByRole('button', { name: 'Расшифровка' }).tap()
    await expect(editor).toHaveValue(transcript)
    await expect(page.getByRole('button', { name: /Доступно/ })).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.clock.fastForward(7_201_000)
    await expect(page.getByRole('button', { name: 'Сформировать итоги' })).toBeEnabled()
    expect(requests).toBe(1)
  })
})

for (const [status, code, title] of [
  [503, 'SERVICE_BUSY', 'Сервис сейчас занят'],
  [504, undefined, 'Обработка заняла слишком много времени'],
  [502, undefined, 'Не удалось сформировать итоги'],
  [503, undefined, 'Не удалось сформировать итоги'],
] as const) {
  test(`Ошибка ${code ?? status} сохраняет текст и разрешает ручной повтор`, async ({
    page,
  }) => {
    await page.route('**/api/brief', (route) =>
      route.fulfill({ status, json: { code, error: 'Сбой' } }),
    )
    await page.goto('/')
    await page.getByRole('textbox').fill(transcript)
    await page.getByRole('button', { name: 'Сформировать итоги' }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveValue(transcript)
    await expect(page.getByRole('button', { name: 'Повторить' })).toBeEnabled()
  })
}
