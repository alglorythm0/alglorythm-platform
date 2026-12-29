import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (e, v) =>
      e ? reject(e) : resolve(v),
    ),
  )
}
export async function hash(password: string) {
  const salt = randomBytes(24).toString('hex')
  return salt + ':' + (await derive(password, salt)).toString('hex')
}
export async function matches(password: string, stored?: string) {
  const [salt, key] = stored?.split(':') ?? ['missing', '00'.repeat(64)]
  return timingSafeEqual(await derive(password, salt), Buffer.from(key, 'hex')) && !!stored
}
