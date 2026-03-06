import { test, expect } from '@playwright/test'

test('redirects unauthenticated users to login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})

test('login page shows OAuth buttons', async ({ page }) => {
  await page.goto('/en/login')
  await expect(page.getByText('Google')).toBeVisible()
  await expect(page.getByText('GitHub')).toBeVisible()
  await expect(page.getByText('Kakao')).toBeVisible()
})

test('login page shows app name', async ({ page }) => {
  await page.goto('/en/login')
  await expect(page.getByText("Let's Go")).toBeVisible()
})
