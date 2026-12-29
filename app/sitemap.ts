import { db, origin } from '@/lib/db'
import { paths, pub } from '@/lib/registry'
export const dynamic = 'force-dynamic'
export default async function sitemap() {
  const events = await db.event.findMany({
    where: { status: { in: pub } },
    select: { slug: true, updatedAt: true },
  })
  const chapters = await db.chapter.findMany({
    where: { status: { in: ['Active', 'Upcoming'] } },
    select: { slug: true, updatedAt: true },
  })
  return [
    ...paths.filter((p) => !p.includes('#')).map((p) => ({ url: origin() + p })),
    ...events.map((e) => ({ url: origin() + '/events/' + e.slug, lastModified: e.updatedAt })),
    ...chapters.map((c) => ({ url: origin() + '/chapters/' + c.slug, lastModified: c.updatedAt })),
  ]
}
