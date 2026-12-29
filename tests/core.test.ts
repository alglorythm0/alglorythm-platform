import { test } from 'node:test'
import assert from 'node:assert/strict'
import { available, eventState, localInput, fields, formFields, names, roles } from '../lib/registry'
import { validate, csvCell } from '../lib/validation'
import { hash, matches } from '../lib/password'
import { Prisma } from '@prisma/client'
test('IST midnight round trip and exact end cutoff', () => {
  const time = validate(
    fields('event').filter((f) => f.name === 'start'),
    { start: '2027-01-01T00:00' },
  ).start
  assert.equal(time.toISOString(), '2026-12-31T18:30:00.000Z')
  assert.equal(localInput(time), '2027-01-01T00:00')
  const e = { start: new Date(+time - 1000), end: time, status: 'Published' }
  assert.equal(eventState(e, new Date(+time - 2000)), 'Upcoming')
  assert.equal(eventState(e, new Date(+time - 1)), 'Ongoing')
  assert.equal(eventState(e, time), 'Completed')
  assert.equal(eventState({ ...e, status: 'Cancelled' }, time), 'Cancelled')
})
test('deadline, capacity, draft and cancellation prevent registration', () => {
  const e = {
    end: new Date(1000),
    deadline: new Date(700),
    registration: 'Internal',
    capacity: 2,
    status: 'Published',
  }
  assert.ok(available(e, 1, new Date(699)))
  assert.ok(!available(e, 2, new Date(699)))
  assert.ok(!available(e, 1, new Date(700)))
  for (const status of ['Draft', 'Cancelled', 'Archived', 'Postponed'])
    assert.ok(!available({ ...e, status }, 0, new Date(1)))
})
test('only configured fields are accepted and public cannot assign review status', () => {
  const list = formFields('communityApplication', 'linkedin')
  const info = { name: ' Test ', email: 'AAA@example.com', status: 'Approved', phone: '123' }
  assert.deepEqual(validate(list, info), {
    name: 'Test',
    email: 'aaa@example.com',
    chapterId: null,
    linkedin: null,
  })
  assert.throws(() => validate(list, { ...info, email: 'no' }))
  assert.throws(() => validate(list, { ...info, linkedin: 'javascript:alert(1)' }))
  assert.throws(() =>
    validate(
      fields('event').filter((f) => f.name === 'start'),
      { start: '2027-02-31T02:59' },
    ),
  )
})
test('admin form schema matches database fields', () => {
  for (const m of names) {
    const model = Prisma.dmmf.datamodel.models.find((t) => t.name[0].toLowerCase() + t.name.slice(1) === m)!
    for (const f of fields(m))
      assert.ok(f.name === 'password' || model.fields.some((d) => d.name === f.name), m + '.' + f.name)
  }
  assert.equal(roles['Super Admin'].length, names.length)
  assert.ok(!roles.Reviewer.includes('user'))
})
test('CSV quoting and spreadsheet formula protection', () => {
  assert.equal(csvCell('=2+3'), '"\'=2+3"')
  assert.equal(csvCell('a,"b'), '"a,""b"')
})
test('password verification and invalid account', async () => {
  const h = await hash('correct passphrase')
  assert.ok(await matches('correct passphrase', h))
  assert.ok(!(await matches('incorrect', h)))
  assert.ok(!(await matches('incorrect')))
})
