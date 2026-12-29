import { NextRequest, NextResponse } from 'next/server'
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const dev = process.env.NODE_ENV === 'development'
  const csp =
    "default-src 'self'; script-src 'self' 'nonce-" +
    nonce +
    "' 'strict-dynamic' " +
    (dev ? "'unsafe-eval'" : '') +
    "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self'; connect-src 'self' " +
    (dev ? 'ws:' : '') +
    "; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
  const headers = new Headers(req.headers)
  headers.set('x-nonce', nonce)
  headers.set('Content-Security-Policy', csp)
  const r = NextResponse.next({ request: { headers } })
  r.headers.set('Content-Security-Policy', csp)
  if (/^\/(admin|api)(\/|$)/.test(req.nextUrl.pathname)) {
    r.headers.set('X-Robots-Tag', 'noindex, nofollow')
    r.headers.set('Cache-Control', 'private, no-store')
  }
  return r
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.webp$).*)'] }
