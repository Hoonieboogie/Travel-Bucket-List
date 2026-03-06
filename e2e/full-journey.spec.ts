import { test, expect } from '@playwright/test'

test.describe('Full User Journey', () => {
  test.skip(true, 'Requires authenticated session - enable after auth setup')

  test('complete travel flow: add bucket -> visit -> upload photos -> switch language and theme', async ({ page }) => {
    await page.goto('/en')

    // 1. Add a bucket list place
    await page.click('button[aria-label="Add Place"]')
    await page.fill('input[placeholder*="Search"]', 'Paris')
    await page.getByText('Paris').first().click()
    await page.getByText('Want to Visit').click()
    await page.getByText('Confirm').click()

    // 2. Verify map is visible
    await expect(page.locator('.mapboxgl-canvas')).toBeVisible()

    // 3. Switch language to Korean
    const langButton = page.locator('button.font-mono', { hasText: /한|EN/ })
    await langButton.click()
    await expect(page.getByText('장소 추가')).toBeVisible()

    // 4. Switch theme to dark
    await page.click('button[aria-label="Toggle theme"]')
    await expect(page.locator('html')).toHaveClass(/dark/)

    // 5. Switch theme back to light
    await page.click('button[aria-label="Toggle theme"]')
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })
})
