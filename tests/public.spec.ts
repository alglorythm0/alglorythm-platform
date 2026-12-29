import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { db } from '../lib/db'
import { hash } from '../lib/password'
import { randomUUID } from 'crypto'
import { names, paths } from '../lib/registry'
const base = process.env.APP_URL!
const dbUrl = new URL(process.env.DATABASE_URL!)
if (
  !['localhost', '127.0.0.1'].includes(dbUrl.hostname) ||
  !dbUrl.pathname.endsWith('_test') ||
  !['localhost', '127.0.0.1'].includes(new URL(base).hostname)
)
  throw Error('Use local APP_URL and an isolated local database ending in _test')
const key = randomUUID(),
  email = key + '@example.test',
  password = randomUUID()
const headers = { Origin: base }
let chapterId: string, categoryId: string, other: string
test.beforeAll(async () => {
  await db.rateBucket.deleteMany({})
  chapterId = (await db.chapter.findUniqueOrThrow({ where: { slug: 'delhi-ncr' } })).id
  categoryId = (await db.eventCategory.findFirstOrThrow()).id
  const passwordHash = await hash(password)
  other = (
    await db.chapter.create({ data: { slug: key, name: key, city: 'Test', state: 'Test', description: key } })
  ).id
  for (const [i, name] of ['Super Admin', 'Chapter Admin', 'Reviewer'].entries()) {
    await db.user.create({
      data: {
        name: key,
        email: i + email,
        passwordHash,
        role: { connect: { name } },
        chapter: i === 1 ? { connect: { id: chapterId } } : undefined,
      },
    })
  }
})
test.afterAll(async () => {
  const users = (await db.user.findMany({ where: { name: key } })).map((r) => r.id)
  await db.auditLog.deleteMany({ where: { userId: { in: users } } })
  await db.user.deleteMany({ where: { id: { in: users } } })
  await db.certificate.deleteMany({ where: { event: { slug: key } } })
  await db.eventRegistration.deleteMany({ where: { event: { slug: key } } })
  await db.event.deleteMany({ where: { slug: { in: [key, key + '-bad', key + '-none'] } } })
  await db.communityApplication.deleteMany({ where: { email } })
  await db.contactInquiry.deleteMany({ where: { email } })
  await db.sponsorshipInquiry.deleteMany({ where: { email } })
  await db.recruitmentApplication.deleteMany({ where: { email } })
  await db.recruitmentOpening.deleteMany({ where: { name: key } })
  await db.mediaAsset.deleteMany({ where: { name: key } })
  await db.partner.deleteMany({ where: { name: key } })
  await db.initiative.deleteMany({ where: { name: key } })
  await db.project.deleteMany({ where: { name: key } })
  await db.teamMember.deleteMany({ where: { name: key } })
  await db.package.deleteMany({ where: { name: key } })
  await db.announcement.deleteMany({ where: { name: key } })
  await db.chapter.deleteMany({ where: { slug: key } })
  await db.statistic.deleteMany({ where: { name: key } })
  await db.$disconnect()
})
test('public routes, unpublished details, canonical and navigation', async ({ request }) => {
  for (const path of paths) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(200)
    expect(await res.text()).toContain('canonical')
  }
  for (const path of ['/', '/events', '/events/prompt-wars', '/sitemap.xml']) {
    const res = await request.get(path)
    expect(await res.text()).not.toContain('Prompt Wars')
  }
  const r = await request.get('/admin')
  expect(r.headers()['x-robots-tag']).toContain('noindex')
  expect(await r.text()).toContain('Staff sign in')
  expect(
    (await request.post('/api/export', { headers, data: { module: 'communityApplication' } })).status(),
  ).toBe(401)
  expect(
    (await request.post('/api/submit', { headers: { Origin: 'https://example.com' }, data: {} })).status(),
  ).toBe(403)
})
test('responsive public navigation, assistant and accessible forms', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width)
    if (width === 390) {
      await page.getByRole('button', { name: 'Open menu' }).click()
      await page.locator('#more').getByText('Events', { exact: true }).click()
      await expect(page).toHaveURL(/\/events$/)
    }
  }
  await page.getByRole('button', { name: 'Ask AlGlory AI' }).click()
  await page.locator('aside').getByText('Chapters', { exact: true }).click()
  await expect(page.locator('.chat')).toContainText('Delhi NCR')
  await page.getByRole('button', { name: 'Close assistant' }).click()
  for (const path of ['/', '/join', '/events', '/partners', '/admin']) {
    await page.goto(path)
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect.soft(scan.violations.map((v) => [path, v.id, v.nodes.map((n) => n.target)])).toEqual([])
  }
})
test('public layouts stay within the viewport during transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const path of paths.slice(1, 14)) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path + ' at ' + width,
      ).toBeLessThanOrEqual(width)
    }
  }
})
test('membership and inbox submissions persist without staff fields', async ({ page, request }) => {
  await page.goto('/join')
  await page.getByLabel('Full name').fill(key)
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Apply to join' }).click()
  await expect(page.getByRole('status')).toContainText('received')
  expect(await db.communityApplication.findFirst({ where: { email } })).toMatchObject({
    status: 'Pending',
    notes: null,
  })
  const r = await db.recruitmentOpening.create({
    data: {
      name: key,
      location: key,
      requirements: key,
      description: key,
      responsibilities: key,
      open: true,
      status: 'Published',
      deadline: new Date(Date.now() + 600000),
    },
  })
  for (const [module, extra] of Object.entries({
    contactInquiry: { subject: key },
    sponsorshipInquiry: { organization: key, designation: key, interest: 'Gold Sponsor' },
    recruitmentApplication: { openingId: r.id, reason: key },
  })) {
    const res = await request.post('/api/submit', {
      headers,
      data: { module, data: { email, name: key, message: key, status: 'Approved', ...extra } },
    })
    expect(res.status(), await res.text()).toBe(200)
  }
  expect(await db.recruitmentApplication.count({ where: { email, status: 'Pending' } })).toBe(1)
  expect(await db.sponsorshipInquiry.count({ where: { email } })).toBe(1)
  expect(await db.contactInquiry.count({ where: { email } })).toBe(1)
})
test('staff login, all modules, publication, capacity race, CSV, certificate revocation and session expiry', async ({
  page,
}) => {
  const request = page.request
  const post = (action: string, data: object) => request.post('/api/' + action, { headers, data })
  expect((await post('login', { email: '0' + email, password: 'incorrect' })).status()).toBe(401)
  await page.goto('/admin')
  await page.getByLabel('Email').fill('0' + email)
  await page.getByLabel('Password').fill(password)
  await page.getByText('Sign in', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible({ timeout: 15000 })
  expect((await page.context().cookies()).find((c) => c.name === 'alg_session')?.httpOnly).toBe(true)
  for (const m of names) {
    const res = await request.get('/admin/' + m)
    expect(res.status(), m).toBe(200)
    const body = await res.text()
    expect(body).not.toContain('NEXT_HTTP_ERROR_FALLBACK')
    expect(body).not.toContain('passwordHash')
  }
  const reviewer = await db.role.findUniqueOrThrow({
    where: { name: 'Reviewer' },
    include: { permissions: true },
  })
  const permissions = reviewer.permissions.map((p) => p.name)
  try {
    expect((await post('permissions', { id: reviewer.id, permissions: ['user'] })).status()).toBe(403)
    expect((await post('permissions', { id: reviewer.id, permissions: [] })).status()).toBe(200)
    expect(await db.permission.count({ where: { roles: { some: { id: reviewer.id } } } })).toBe(0)
  } finally {
    await db.role.update({
      where: { id: reviewer.id },
      data: { permissions: { set: permissions.map((name) => ({ name })) } },
    })
  }
  await page.goto('/admin/statistic')
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByLabel('Name *').fill(key)
  await page.getByLabel('Value *').fill('42')
  await page.getByLabel('Status *').selectOption('Published')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Changes saved.')).toBeVisible()
  expect(await (await request.get('/')).text()).toContain(key)
  const stat = await db.statistic.findUniqueOrThrow({ where: { name: key } })
  expect(
    (
      await post('save', {
        module: 'statistic',
        id: stat.id,
        version: stat.updatedAt,
        data: { ...stat, status: 'Archived' },
      })
    ).status(),
  ).toBe(200)
  expect(await (await request.get('/')).text()).not.toContain(key)
  const data = {
    name: 'QA ' + key,
    slug: key,
    categoryId,
    chapterId,
    description: 'QA registered',
    registration: 'Internal',
    capacity: 1,
    featured: false,
    start: '2099-01-01T09:00',
    end: '2099-01-02T09:00',
    status: 'Draft',
  }
  const save = await post('save', { module: 'event', data })
  expect(save.status(), await save.text()).toBe(200)
  expect(await (await request.get('/events/' + key)).text()).not.toContain(data.name)
  const e = await db.event.findUniqueOrThrow({ where: { slug: key } })
  expect(
    (
      await post('save', {
        module: 'event',
        id: e.id,
        version: e.updatedAt,
        data: { ...data, status: 'Published' },
      })
    ).status(),
  ).toBe(200)
  await page.goto('/events/' + key)
  await expect(page.getByRole('heading', { name: data.name })).toBeVisible()
  const published = { name: key, status: 'Published', description: key }
  const create = async (module: string, data: object) => {
    const r = await post('save', { module, data })
    expect(r.status(), module + ' ' + (await r.text())).toBe(200)
  }
  await create('partner', {
    name: key,
    status: 'Unconfirmed',
    category: 'Gold Sponsor',
    scope: 'Event',
    priority: 0,
  })
  const partner = await db.partner.findFirstOrThrow({ where: { name: key } })
  await create('eventPartner', { eventId: e.id, partnerId: partner.id, category: 'Gold Sponsor' })
  expect(await (await request.get('/events/' + key)).text()).not.toContain('Gold Sponsor')
  expect(
    (
      await post('save', {
        module: 'partner',
        id: partner.id,
        version: partner.updatedAt,
        data: { ...partner, status: 'Confirmed' },
      })
    ).status(),
  ).toBe(200)
  await create('mediaAsset', { ...published, chapterId, category: 'Recap' })
  const asset = await db.mediaAsset.findFirstOrThrow({ where: { name: key } })
  await create('gallery', { eventId: e.id, mediaId: asset.id })
  await create('eventAgenda', { name: key, eventId: e.id, time: '2099-01-01T09:30' })
  await create('eventSpeaker', { name: key, eventId: e.id, kind: 'Mentor' })
  await create('fAQ', { name: key, eventId: e.id, answer: key, status: 'Published' })
  await create('teamMember', {
    name: key,
    designation: 'Test',
    priority: 2,
    active: true,
    lead: false,
    chapterId,
  })
  await create('project', { ...published, stack: key, stage: key, category: key, contributors: key })
  await create('initiative', { ...published, category: key })
  await create('announcement', published)
  await create('package', published)
  for (const path of [
    '/projects',
    '/media',
    '/partners',
    '/team',
    '/ecosystem',
    '/chapters/delhi-ncr',
    '/events?registration=Open',
    '/',
  ]) {
    expect(await (await request.get(path)).text(), path).toContain(key)
  }
  const eventBody = await (await request.get('/events/' + key)).text()
  for (const text of ['Gold Sponsor', 'Gallery', 'Agenda', 'Mentor', 'FAQs'])
    expect(eventBody).toContain(text)
  const race = await Promise.all(
    [0, 1].map((i) =>
      post('submit', { module: 'eventRegistration', data: { name: key, email: i + email, eventId: e.id } }),
    ),
  )
  expect(race.map((r) => r.status()).sort()).toEqual([200, 409])
  expect(await db.eventRegistration.count({ where: { eventId: e.id } })).toBe(1)
  const invalid = await request.post('/api/upload', {
    headers,
    multipart: { file: { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('text') } },
  })
  expect(invalid.status()).toBe(400)
  const good = await request.post('/api/upload', {
    headers,
    multipart: {
      file: {
        name: 'mascot.webp',
        mimeType: 'image/webp',
        buffer: await (await import('node:fs/promises')).readFile('public/mascot.webp'),
      },
    },
  })
  expect(good.status(), await good.text()).toBe(200)
  const { url } = await good.json()
  expect(url).toMatch(/^\/api\/media\/[a-f0-9-]+\.webp$/)
  expect((await request.get(url)).headers()['content-type']).toBe('image/webp')
  await import('node:fs/promises').then((fs) => fs.unlink('uploads/' + url.split('/').pop()))
  const imported = await post('import', {
    csv: 'eventId,name,category,issued,code,revoked\n' + e.id + ',QA,Test,2027-01-02T10:00,,false',
  })
  expect(imported.status(), await imported.text()).toBe(200)
  expect(
    (
      await post('import', {
        csv: 'name,eventId,category,issued,code,revoked\nTest,' + e.id + ',test,2099-01-01T09:00,,maybe',
      })
    ).status(),
  ).toBe(400)
  const cert = await db.certificate.findFirstOrThrow({ where: { eventId: e.id } })
  expect(await (await post('verify', { code: cert.code })).json()).toMatchObject({
    name: 'QA',
    revoked: false,
  })
  expect(
    (
      await post('save', {
        module: 'certificate',
        id: cert.id,
        version: cert.updatedAt,
        data: { ...cert, issued: '2027-01-02T10:00', revoked: true },
      })
    ).status(),
  ).toBe(200)
  expect(await (await post('verify', { code: cert.code })).json()).toMatchObject({ revoked: true })
  expect(await (await post('export', { module: 'certificate', q: cert.code })).text()).toContain(cert.code)
  await post('logout', {})
  expect((await post('export', { module: 'certificate' })).status()).toBe(401)
})
test('chapter boundaries and reviewer restrictions', async ({ request }) => {
  const post = (action: string, data: object) => request.post('/api/' + action, { headers, data })
  expect((await post('login', { email: '1' + email, password })).status()).toBe(200)
  expect((await post('permissions', { id: 'other', permissions: [] })).status()).toBe(403)
  const result = await post('export', { module: 'chapter' })
  expect(result.status()).toBe(200)
  const chapters = await result.text()
  expect(chapters).toContain(chapterId)
  expect(chapters).not.toContain(other)
  const data = { name: key, slug: key + '-none', registration: 'Closed', status: 'Draft', featured: false }
  expect((await post('save', { module: 'event', data })).status()).toBe(403)
  const foreign = await db.chapter.findUniqueOrThrow({ where: { id: other } })
  expect(
    (
      await post('save', { module: 'chapter', id: other, version: foreign.updatedAt, data: foreign })
    ).status(),
  ).toBe(404)
  expect((await post('save', { module: 'event', data: { ...data, chapterId } })).status()).toBe(200)
  const event = await db.event.findUniqueOrThrow({ where: { slug: data.slug } })
  expect(
    (
      await post('save', {
        module: 'event',
        id: event.id,
        version: event.updatedAt,
        data: { ...data, chapterId: other },
      })
    ).status(),
  ).toBe(403)
  expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).chapterId).toBe(chapterId)
  expect(
    (
      await post('save', {
        module: 'event',
        data: {
          name: key,
          slug: key + '-bad',
          chapterId: other,
          registration: 'Closed',
          status: 'Draft',
          featured: false,
        },
      })
    ).status(),
  ).toBe(403)
  expect((await post('export', { module: 'user' })).status()).toBe(403)
  expect((await post('login', { email: '2' + email, password })).status()).toBe(200)
  expect((await post('save', { module: 'event', data: {} })).status()).toBe(403)
  expect((await post('export', { module: 'communityApplication' })).status()).toBe(200)
})
