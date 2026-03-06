import { test, expect } from '@playwright/test'

test.describe('Add Place', () => {
  test.skip(true, 'Requires authenticated session - enable after auth setup')

  test('opens add place modal', async ({ page }) => {
    await page.goto('/en')
    await page.click('button[aria-label="Add Place"]')
    await expect(page.getByText('Add Place')).toBeVisible()
  })

  test('searches for a city', async ({ page }) => {
    await page.goto('/en')
    await page.click('button[aria-label="Add Place"]')
    await page.fill('input[placeholder*="Search"]', 'Seoul')
    await expect(page.getByText('Seoul')).toBeVisible({ timeout: 5000 })
  })
})
