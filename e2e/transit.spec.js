import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { STORAGE_KEY, twoTaskProject } from './fixtures.js'

test('Transit preserves a classic plan, edits a package and date, undoes and exports all rows', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [
      STORAGE_KEY,
      {
        ...twoTaskProject,
        schemaVersion: 1,
        title: 'Award period',
      },
    ],
  )
  await page.reload()
  const button = (name) => page.getByRole('button', { name, exact: true })
  await expect(page.getByRole('heading', { name: /Award period/ })).toBeVisible()
  await button('Filter Delivery').click()
  await expect(page.locator('.activity')).toHaveCount(1)
  await page.locator('.activity').press('Enter')
  await button('Planning').click()
  await page.locator('[name=start]').fill('2026-03-01')
  await button('Save changes').click()
  const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY)
  expect((await saved()).tasks[1]).toMatchObject({ category: 'Planning', start: '2026-03-01' })
  await button('Undo').click()
  await page.reload()
  await button('Filter Delivery').click()
  expect((await saved()).tasks).toEqual(twoTaskProject.tasks)
  await button('Export figure').click()
  await expect(page.getByRole('dialog')).toContainText('Protocol design')
  await expect(page.getByRole('dialog')).toContainText('Fieldwork and analysis')
  const download = page.waitForEvent('download')
  await button('SVG').click()
  expect(await (await download).failure()).toBeNull()
  await page.keyboard.press('Escape')
  await page.goto('/classic')
  await expect(page.getByTestId('gantt-task')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('Transit keyboard workflow and accessibility', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use example' }).click()
  const task = page.locator('.activity').first()
  await expect(task).toBeVisible()
  for (const action of ['view', 'edit']) {
    if (action === 'edit') await task.press('Enter')
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(
      violations
        .filter((v) => ['critical', 'serious'].includes(v.impact))
        .map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.failureSummary)]),
    ).toEqual([])
  }
  await page.keyboard.press('Escape')
  await expect(task).toBeFocused()
})
