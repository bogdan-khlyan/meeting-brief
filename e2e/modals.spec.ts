import { expect, test } from '@playwright/test'

test('Справка закрывается по Escape и клику по фону, возвращая фокус', async ({
  page,
}) => {
  await page.goto('/')
  const help = page.getByRole('button', { name: 'Как это работает' })
  const modal = page.getByRole('dialog', { name: 'Как это работает' })
  const body = page.locator('body')

  await help.click()
  await expect(modal).toBeVisible()
  await expect(body).toHaveCSS('overflow', 'hidden')
  await expect(modal.getByRole('button', { name: 'Закрыть' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(modal).toHaveCount(0)
  await expect(help).toBeFocused()
  await expect(body).not.toHaveCSS('overflow', 'hidden')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await help.click()
  await modal.getByRole('heading').click()
  await expect(modal).toBeVisible()
  await page.mouse.click(10, 10)
  await expect(modal).toHaveCount(0)
  await expect(help).toBeFocused()
})

test('На телефоне справка прокручивается и закрывается свайпом за ручку', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Как это работает' }).click()
  const modal = page.getByRole('dialog')
  await expect(modal).toBeVisible()
  await modal.evaluate(async (dialog) => {
    await Promise.all(dialog.getAnimations().map((animation) => animation.finished))
  })
  const last = modal.getByText(/Для знакомства/)
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport()
  await expect(modal.getByRole('button', { name: 'Закрыть' })).toBeInViewport()
  const box = await modal.boundingBox()
  if (!box) {
    throw new Error('Панель не открылась')
  }
  expect(box.width).toBe(320)
  expect(box.y + box.height).toBeCloseTo(568, 0)
  await page.mouse.move(160, box.y + 14)
  await page.mouse.down()
  await page.mouse.move(160, box.y + 54)
  await page.mouse.up()
  await expect(modal).toHaveCSS('translate', 'none')
  await page.mouse.move(160, box.y + 14)
  await page.mouse.down()
  await page.mouse.move(160, box.y + 165, { steps: 6 })
  await page.mouse.up()
  await expect(modal).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
})
