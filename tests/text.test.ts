import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventLocation, meaningful, proposed, summary } from '../lib/text'

test('extracts a short plain paragraph without URLs, HTML or the display headline', () => {
  assert.equal(
    summary(
      '# Title\n\n**Strapline**\n\nVisit [our **team**](https://example.org) for *more*.\n\nNext paragraph.',
    ),
    'Visit our team for more.',
  )
  assert.equal(summary('<script>alert(1)</script>\n\n**Welcome**'), 'Welcome')
  assert.ok(summary('hello '.repeat(80)).length <= 155)
  assert.equal(summary('—'), '')
})
test('TBA is never a claimed venue or address', () => {
  assert.deepEqual(eventLocation({ venue: 'TBA', city: 'Delhi NCR' }), {
    city: 'Delhi NCR',
    venue: undefined,
    label: 'Delhi NCR · Venue TBA',
  })
  assert.equal(eventLocation({ venue: null }).label, 'Venue TBA')
  assert.equal(meaningful(' - '), undefined)
  assert.equal(proposed('**Proposed Date:** 10 March'), true)
})
