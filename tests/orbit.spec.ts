import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { db } from '../lib/db'
import AxeBuilder from '@axe-core/playwright'

const url = new URL(process.env.DATABASE_URL!)
if (
  ![url, new URL(process.env.APP_URL!)].every((u) => ['localhost', '127.0.0.1'].includes(u.hostname)) ||
  !url.pathname.endsWith('_test')
)
  throw Error('Use a local test database')
test.use({ hasTouch: true, reducedMotion: 'reduce' })
test('orbit handles zero, one and multiple events, keyboard, touch and filters', async ({ page }) => {
  test.setTimeout(120000)
  const key = randomUUID(),
    chapter = await db.chapter.findFirstOrThrow({ where: { slug: 'delhi-ncr' } })
  const bugs: string[] = []
  page.on('pageerror', (e) => bugs.push(e.message))
  const add = async (n: number) =>
    db.event.create({
      data: {
        name: 'Local workshop ' + n,
        slug: key + '-' + n,
        status: 'Published',
        registration: n % 2 ? 'Internal' : 'Closed',
        city: 'Delhi NCR',
        venue: 'TBA',
        description: 'Local event for navigation testing.',
        chapter: { connect: { id: chapter.id } },
        category: { connect: { name: n % 2 ? 'Workshop' : 'Hackathon' } },
        start: new Date(Date.now() + n * 3600000),
        end: new Date(Date.now() + (n + 1) * 3600000),
      },
    })
  const card = page.locator('#chosenEvent')
  const next = page.getByRole('button', { name: 'Next event' }),
    prev = page.getByRole('button', { name: 'Previous event' })
  try {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Explore past events' })).toHaveAttribute(
      'href',
      '/events?when=Past',
    )
    await expect(page.locator('.node')).toHaveCount(0)
    await add(1)
    await page.reload()
    await expect(card).toContainText('Local workshop 1')
    await expect(next).toHaveCount(0)
    await expect(prev).toHaveCount(0)
    for (let i = 2; i <= 6; i++) await add(i)
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      await page.reload()
      await expect(page.locator('.node')).toHaveCount(5)
      await expect(page.locator('.ticker>div')).toHaveCSS('animation-name', 'none')
      const first = page.locator('.node').first()
      await first.focus()
      await page.keyboard.press('ArrowRight')
      await expect(card).toContainText('Local workshop 2')
      await expect(page.locator('.node[aria-pressed=true]')).toBeFocused()
      await page.keyboard.press('End')
      await expect(card).toContainText('Local workshop 6')
      await next.tap()
      await expect(card).toContainText('Local workshop 1')
      await prev.tap()
      await expect(card).toContainText('Local workshop 6')
      await next.tap()
      await page.locator('.node').nth(2).tap()
      await expect(card.locator('a')).toHaveAttribute('href', '/events/' + key + '-3')
      await page.locator('.categoryBar').getByText('Hackathon', { exact: true }).tap()
      await expect(page.locator('.listing')).toHaveCount(3)
      await expect(page.locator('.node')).toHaveCount(3)
      await expect(card).toContainText('Local workshop 2')
      await expect(page.locator('.listing').first()).toContainText('Registration closed')
      await expect(page.locator('.node').first()).toHaveCSS('width', '46px')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      if (width === 390) {
        const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
        expect.soft(scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
      }
      await card.locator('a').tap()
      await expect(page).toHaveURL(new RegExp(key + '-2$'))
      await expect(page.locator('.brief')).toContainText('Registration closed')
      await page.goto('/')
    }
    expect(bugs).toEqual([])
  } finally {
    await db.event.deleteMany({ where: { slug: { startsWith: key + '-' } } })
    await db.$disconnect()
  }
})
