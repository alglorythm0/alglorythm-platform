import { test } from 'node:test'
import assert from 'node:assert/strict'

test('poster resizing stays within the configured public media bucket', async () => {
  const previous = process.env.SUPABASE_URL
  const host = 'https://media.example.test'
  process.env.SUPABASE_URL = host
  try {
    const { canResizePoster } = await import('../lib/thumbnail')
    const bucket = host + '/storage/v1/object/public/media/'
    assert.equal(canResizePoster(bucket + 'poster-1.webp'), true)
    for (const invalid of [
      null,
      '/mascot.webp',
      bucket + '../other/test.webp',
      bucket + 'poster.webp?version=2',
      bucket + 'poster.svg',
      bucket.replace('media.example.test', 'other.example.test') + 'poster.webp',
    ]) {
      assert.equal(canResizePoster(invalid), false)
    }
  } finally {
    if (previous === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = previous
  }
})
