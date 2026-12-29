import { cookies } from 'next/headers'
import { createHmac, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { db, check, origin } from './db'
import { matches } from './password'
const cookie = 'alg_session'
function digest(value: string, secret = process.env.SESSION_SECRET) {
  check(secret && secret.length >= 32, 'Server configuration incomplete', 500)
  return createHmac('sha256', secret).update(value).digest('hex')
}
export async function guard(req: Request, area: string, limit = 40, identity?: string) {
  check(req.headers.get('origin') === origin(), 'Invalid request origin', 403)
  const ip =
    identity ??
    (process.env.VERCEL ? req.headers.get('x-vercel-forwarded-for')?.split(',')[0] : null) ??
    'local'
  const now = Date.now(),
    window = 600000
  const key = digest(area + ':' + ip + ':' + Math.floor(now / window), process.env.IP_HASH_SALT || '')
  const r = await db.rateBucket.upsert({
    where: { key },
    create: { key, expires: new Date(now + window) },
    update: { count: { increment: 1 } },
  })
  check(r.count <= limit, 'Too many requests. Try again in ten minutes.', 429)
  if (Math.random() < 0.02)
    await db.$transaction([
      db.rateBucket.deleteMany({ where: { expires: { lt: new Date() } } }),
      db.session.deleteMany({ where: { expires: { lt: new Date() } } }),
    ])
}
export async function login(req: Request, input: unknown) {
  const { email, password } = z
    .object({ email: z.string().trim().email().max(254).toLowerCase(), password: z.string().min(1).max(256) })
    .parse(input)
  await guard(req, 'account', 8, email)
  const user = await db.user.findUnique({ where: { email } })
  check((await matches(password, user?.passwordHash)) && user?.active, 'Invalid email or password', 401)
  const token = randomBytes(32).toString('hex'),
    expires = new Date(Date.now() + 8 * 3600000)
  await db.$transaction([
    db.session.create({ data: { userId: user.id, token: digest(token), expires } }),
    db.auditLog.create({ data: { userId: user.id, resource: 'session', action: 'Sign in' } }),
  ])
  ;(await cookies()).set(cookie, token, {
    httpOnly: true,
    secure: origin().startsWith('https:'),
    sameSite: 'lax',
    path: '/',
    expires,
  })
}
export async function logout() {
  const jar = await cookies()
  await db.session.deleteMany({ where: { token: digest(jar.get(cookie)?.value ?? '') } })
  jar.delete(cookie)
}
export async function current() {
  const token = (await cookies()).get(cookie)?.value
  if (!token) return null
  const session = await db.session.findUnique({
    where: { token: digest(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          active: true,
          chapterId: true,
          role: { include: { permissions: true } },
        },
      },
    },
  })
  if (!session || session.expires <= new Date() || !session.user.active) return null
  return session.user
}
export type Actor = NonNullable<Awaited<ReturnType<typeof current>>>
export const can = (u: Actor, m: string) => u.role.permissions.some((p) => p.name === m)
export function scope(u: Actor, m: string): Record<string, unknown> {
  check(can(u, m), 'Access denied', 403)
  if (u.role.name !== 'Chapter Admin') return {}
  const chapterId = u.chapterId
  check(chapterId, 'Chapter required', 403)
  switch (m) {
    case 'chapter':
      return { id: chapterId }
    case 'eventAgenda':
    case 'eventSpeaker':
    case 'eventRegistration':
    case 'certificate':
    case 'gallery':
    case 'fAQ':
      return { event: { chapterId } }
    case 'recruitmentApplication':
      return { opening: { chapterId } }
    case 'event':
    case 'teamMember':
    case 'mediaAsset':
    case 'communityApplication':
    case 'recruitmentOpening':
    case 'project':
      return { chapterId }
    default:
      check(false, 'Access denied', 403)
  }
}
