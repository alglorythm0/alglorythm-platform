import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { db } from '../lib/db'
import AxeBuilder from '@axe-core/playwright'
const url = new URL(process.env.DATABASE_URL!)
const base = new URL(process.env.APP_URL!)
if (
  ![url, base].every((u) => ['localhost', '127.0.0.1'].includes(u.hostname)) ||
  !url.pathname.endsWith('_test')
)
  throw Error('Requires isolated localhost test database')
const slug = randomUUID(),
  email = slug + '@example.test'
const title = 'Test workshop ' + slug.slice(0, 6)
const desc = 'Learn about **Markdown** at a [workshop](https://example.org).'
const path = '/events/' + slug
test.beforeAll(async () => {
  const chapter = await db.chapter.findUniqueOrThrow({ where: { slug: 'delhi-ncr' } })
  await db.event.create({
    data: {
      slug,
      name: title,
      category: { connect: { name: 'Workshop' } },
      chapter: { connect: { id: chapter.id } },
      city: 'Delhi NCR',
      venue: 'TBA',
      eligibility: 'Students',
      image: '/mascot.webp',
      status: 'Published',
      registration: 'Internal',
      start: new Date(Date.now() + 3600000),
      end: new Date(Date.now() + 7200000),
      prize: '—',
      description:
        '# Workshop\n\n' +
        desc +
        '\n\n## Topics\n\n- Lists\n- Links\n\n<script>window.bad=true</script>\n\n[Unsafe](javascript:alert(1))',
    },
  })
})
test.afterAll(async () => {
  await db.eventRegistration.deleteMany({ where: { event: { slug } } })
  await db.event.deleteMany({ where: { slug } })
  await db.communityApplication.deleteMany({ where: { email } })
  await db.sponsorshipInquiry.deleteMany({ where: { email } })
  await db.$disconnect()
})
test('keyboard, overview, filters, structured facts and registration at all breakpoints', async ({
  page,
  request,
}) => {
  test.setTimeout(150000)
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await page.keyboard.press('Tab')
    await expect(page.locator('.skip')).toBeFocused()
    await page.getByRole('button', { name: 'Pause animations' }).click()
    await expect(page.locator('.ticker')).toHaveClass(/paused/)
    await page.getByRole('button', { name: 'Resume animations' }).click()
    if (width <= 768) {
      const menu = page.getByRole('button', { name: 'Open menu' })
      await menu.click()
      await page.keyboard.press('Escape')
      await expect(menu).toBeFocused()
    }
    await expect(page.locator('#chosenEvent')).toContainText(title)
    await page.getByRole('link', { name: 'Explore Events' }).click()
    await page.getByLabel('Search').fill(title)
    await page.getByLabel('Registration').selectOption('Open')
    await page.getByRole('button', { name: 'Apply' }).click()
    await expect(page.locator('.event')).toHaveCount(1)
    const card = page.getByRole('link', { name: 'View event — ' + title })
    await expect(card.locator('p')).toHaveText('Learn about Markdown at a workshop.')
    await card.press('Enter')
    await expect(page).toHaveURL(base.origin + path)
    await expect(page.locator('.eventFacts')).toContainText('Venue TBA')
    await expect(page.locator('.story li')).toHaveCount(2)
    await expect(page.locator('.story a')).toHaveCount(1)
    await expect(page.locator('main')).not.toContainText('Prize pool')
    await expect(page.locator('main')).not.toContainText('window.bad')
    // While navigating, Next may briefly retain the old page's metadata.
    // Wait for exactly one matching tag with the event-specific value.
    for (const [selector, content] of [
      ['meta[property="og:description"]', 'Learn about Markdown at a workshop.'],
      ['meta[name="twitter:image"]', base.origin + '/mascot.webp'],
    ]) {
      await expect
        .poll(() =>
          page.locator(selector).evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content'))),
        )
        .toEqual([content])
    }
    const action = page.getByRole('link', { name: 'Register', exact: true })
    await expect(action).toHaveAttribute('href', '#register')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    if (width === 360) {
      expect((await action.boundingBox())!.y).toBeLessThan((await page.locator('.artFrame').boundingBox())!.y)
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      expect.soft(scan.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
    }
    await action.click()
    await expect(page).toHaveURL(/#register$/)
  }
  await page.getByLabel('Name *').fill(title)
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Register', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Registration received')
  expect(await db.eventRegistration.count({ where: { email } })).toBe(1)
  const response = await request.get(path, { headers: { 'user-agent': 'Twitterbot' } })
  expect(response.headers()['content-security-policy']).toContain("object-src 'none'")
  const html = await response.text()
  expect(html).not.toContain(email)
  expect(html).toContain('<time')
  expect(html).toContain('application/ld+json')
  expect(html).toContain('RegisterAction')
  expect(html).toContain('BreadcrumbList')
  expect(html).not.toContain('"address":"TBA"')
})
test('membership recovery and sponsorship write only after successful submissions', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/community#join')
  await page.getByLabel('Full name').fill(title)
  await page.getByLabel('Email address').fill(email)
  await expect(page.getByLabel('Phone number')).toBeHidden()
  await page.locator('#join summary').click()
  await page.getByLabel('Phone number').fill('wrong')
  const submit = page.getByRole('button', { name: 'Apply to join' })
  await submit.click()
  await expect(page.locator('main').getByRole('alert')).toContainText('phone number')
  await page.getByLabel('Phone number').clear()
  await page.route('**/api/submit', (route) => route.fulfill({ status: 200, json: { ok: false } }), {
    times: 1,
  })
  await submit.click()
  await expect(page.locator('main').getByRole('alert')).toContainText('confirm')
  await expect(page.getByLabel('Full name')).toHaveValue(title)
  await submit.click()
  await expect(page.getByRole('status')).toContainText('received')
  expect(await db.communityApplication.count({ where: { email } })).toBe(1)
  await page.goto('/partners#inquire')
  for (const [name, content] of Object.entries({
    organization: title,
    name: title,
    email,
    designation: title,
    message: title,
  }))
    await page.locator('#inquire [name="' + name + '"]').fill(content)
  await page.getByLabel('Partnership interest').selectOption('Venue Partner')
  await page.locator('#inquire summary').click()
  await page.getByLabel('Event Interest').fill(title)
  const send = page.getByRole('button', { name: 'Send inquiry' })
  await page.route('**/api/submit', (route) => route.abort(), { times: 1 })
  await send.click()
  await expect(page.locator('main').getByRole('alert')).toContainText('connection')
  await expect(page.getByLabel('Official email')).toHaveValue(email)
  await send.click()
  await expect(page.getByRole('status')).toContainText('received')
  expect(await db.sponsorshipInquiry.count({ where: { email, eventInterest: title } })).toBe(1)
})
