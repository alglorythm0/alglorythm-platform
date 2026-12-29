import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storageHeaders } from '../lib/storage'

test('Supabase secret keys are sent only as apikey', () => {
  assert.deepEqual(storageHeaders('sb_secret_test'), {
    apikey: 'sb_secret_test',
    'Content-Type': 'image/webp',
  })
})

test('legacy Supabase JWT storage authentication remains available', () => {
  assert.deepEqual(storageHeaders('legacy.test.jwt'), {
    apikey: 'legacy.test.jwt',
    authorization: 'Bearer legacy.test.jwt',
    'Content-Type': 'image/webp',
  })
})
