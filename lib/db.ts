import { PrismaClient } from '@prisma/client'
const g = globalThis as unknown as { prisma?: PrismaClient }
const datasourceUrl =
  process.env.DATABASE_URL || (process.env.VERCEL ? process.env.POSTGRES_PRISMA_URL : undefined)
export const db = (g.prisma ??= new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined))
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export function check(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new Problem(message, status)
}
export const origin = () => new URL(process.env.APP_URL!).origin
export function validateDeployment() {
  if (process.env.VERCEL) {
    check(
      process.env.SESSION_SECRET &&
        process.env.SESSION_SECRET.length >= 32 &&
        process.env.IP_HASH_SALT &&
        process.env.IP_HASH_SALT.length >= 32,
      'Secrets missing',
      500,
    )
    for (const key of ['APP_URL', 'NEXT_PUBLIC_SITE_URL', 'DATABASE_URL']) {
      const u = new URL((key === 'DATABASE_URL' ? datasourceUrl : process.env[key])!)
      check(
        !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) &&
          (key === 'DATABASE_URL' ? u.protocol.startsWith('postgres') : u.protocol === 'https:'),
        'Invalid production configuration',
        500,
      )
    }
    check(process.env.STORAGE_DRIVER === 'supabase', 'Configure persistent storage', 500)
    check(
      process.env.SUPABASE_URL?.startsWith('https://') &&
        (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY),
      'Storage credentials missing',
      500,
    )
  }
}
