import { strict as assert } from 'node:assert'
import { paths } from '../lib/registry'

// No test fixtures or user data. Run against the canonical origin after deployment.
async function verify() {
  const target = new URL(process.argv[2])
  const { origin } = target
  assert(target.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(target.hostname))
  let checks = 0
  async function probe(path: string, status = 200, body?: object) {
    const response = await fetch(origin + path, {
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
      ...(body && {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
    assert.equal(response.status, status, path + ' returned HTTP ' + response.status)
    const text = await response.text()
    assert(!text.includes('NEXT_HTTP_ERROR_FALLBACK') && !text.includes('Application error:'), path)
    checks++
    return { text, headers: response.headers }
  }
  for (const path of paths.filter((p) => !p.includes('#'))) {
    const { text, headers } = await probe(path)
    const canonical = text.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
    assert(canonical && new URL(canonical).href === origin + path, 'Canonical mismatch on ' + path)
    assert(headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), path)
    if (path === '/') assert(text.includes('AlGloryThM'))
    if (['/partners', '/contact', '/join', '/verify'].includes(path)) assert(text.includes('<form'), path)
  }
  const sitemap = (await probe('/sitemap.xml')).text
  assert(!sitemap.includes('/admin') && sitemap.includes(origin + '/events'))
  for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const link = new URL(match[1])
    assert.equal(link.origin, origin)
    if (/^\/(chapters|events)\//.test(link.pathname)) await probe(link.pathname)
  }
  assert((await probe('/robots.txt')).text.includes('/admin'))
  const admin = await probe('/admin')
  assert(admin.text.includes('Staff sign in'))
  assert(admin.headers.get('x-robots-tag')?.includes('noindex'))
  await probe('/api/export', 401, { module: 'communityApplication' })
  await probe('/api/save', 401, { module: 'event' })
  await probe('/api/verify', 404, { code: crypto.randomUUID() })
  for (const path of ['/mascot.webp', '/delhi.webp']) {
    const res = await fetch(origin + path, { redirect: 'manual' })
    assert(res.ok && res.headers.get('content-type')?.startsWith('image/webp'), path)
    assert((await res.arrayBuffer()).byteLength > 0, path)
    checks++
  }
  console.log('Passed', checks, 'HTTP checks for', origin)
}
verify().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
