import { expect, test } from '@playwright/test'


test('preview smoke: empty start and example render without browser errors', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByText('Gantt Builder', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Start a grant timeline' })).toBeVisible()
  await page.getByRole('button', { name: 'Use example' }).click()
  await expect(page.locator('.activity')).toHaveCount(12)
  expect(errors).toEqual([])
})
