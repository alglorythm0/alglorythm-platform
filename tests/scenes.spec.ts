import { test, expect } from '@playwright/test'

// Read-only checks for the public presentation, independent of the number of events.
test('cinematic navigation and event filters remain usable without motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 768, height: 844 })
  await page.goto('/')
  const stage = page.locator('.miniature')
  await expect(stage).toBeVisible()
  await expect(stage).toHaveCSS('animation-name', 'none')
  await expect(page.locator('h1 b').first()).toHaveCSS('animation-name', 'none')
  for (const link of await page.locator('.assembly a').all()) {
    await link.focus()
    await expect(link).toBeFocused()
    await expect(link).toHaveAttribute('href', /^\/(events|projects|chapters|partners)$/)
  }
  await page.goto('/events')
  const apply = page.getByRole('button', { name: 'Apply' })
  await apply.scrollIntoViewIfNeeded()
  const bounds = await apply.boundingBox()
  if (!bounds) throw Error('Missing event filter action')
  await page.mouse.move(bounds.x + 8, bounds.y + bounds.height - 1)
  await expect(apply).toHaveCSS('transform', 'none')
  await page.getByLabel('Schedule').selectOption('Past')
  await apply.click()
  await expect(page.getByRole('heading', { name: 'Past events' })).toBeVisible()
})

test('the headline and navigation render before client scripts', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL })
  try {
    await page.goto('/')
    await expect(page.locator('h1')).toBeVisible()
    await page.getByRole('link', { name: 'Explore Events' }).click()
    await expect(page.getByRole('heading', { name: 'Upcoming events' })).toBeVisible()
  } finally {
    await page.close()
  }
})
