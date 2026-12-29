import { cache } from 'react'
import { db, validateDeployment } from './db'
import { pub } from './registry'
export const content = cache(async () => {
  validateDeployment()
  const [sections, settings, nav] = await Promise.all([
    db.pageContent.findMany({ where: { status: 'Published' } }),
    db.siteSetting.findMany({ where: { enabled: true } }),
    db.navigation.findMany({ where: { status: 'Published' }, orderBy: { priority: 'asc' } }),
  ])
  return {
    pages: Object.fromEntries(sections.map((p) => [p.name, p])),
    settings: Object.fromEntries(settings.map((s) => [s.name, s.value.trim()])) as Record<string, string>,
    nav,
  }
})
export const eventSelect = {
  id: true,
  name: true,
  slug: true,
  image: true,
  start: true,
  end: true,
  city: true,
  venue: true,
  category: { select: { name: true } },
  chapter: { select: { name: true, slug: true, status: true } },
  description: true,
  registration: true,
  status: true,
  featured: true,
  deadline: true,
  capacity: true,
  registerUrl: true,
  _count: { select: { registrations: { where: { status: { not: 'Rejected' } } } } },
} as const
export const events = (
  where: import('@prisma/client').Prisma.EventWhereInput = {},
  take: number | null = 6,
  skip = 0,
  past = false,
  chronological = false,
) =>
  db.event.findMany({
    where: { AND: [{ status: { in: pub } }, where] },
    select: eventSelect,
    take: take ?? undefined,
    skip,
    orderBy: [
      ...(chronological ? [] : [{ featured: 'desc' as const }]),
      { start: past ? 'desc' : 'asc' },
      { id: 'asc' },
    ],
  })
export type PublicEvent = Awaited<ReturnType<typeof events>>[number]
export async function answer(question: string) {
  const { settings, pages } = await content()
  if (!settings.Assistant) return null
  const q = question.toLowerCase()
  const faq = await db.fAQ.findMany({ where: { status: 'Published', eventId: null } })
  const words = q.split(/\W+/).filter((w) => w.length > 3)
  const best = faq
    .map((f) => ({ f, n: words.filter((w) => f.name.toLowerCase().includes(w)).length }))
    .sort((a, b) => b.n - a.n)[0]
  if (/register|registration|sign up/.test(q))
    return {
      text: faq.find((f) => /register/i.test(f.name))?.answer || pages.events?.description,
      path: '/events',
    }
  if (/event|meetup|hackathon|upcoming/.test(q)) {
    const next = await events({ end: { gt: new Date() }, status: 'Published' }, 5)
    return {
      text:
        next
          .map(
            (e) => e.name + ' · ' + e.start!.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
          )
          .join('\n') || 'There are no upcoming events published yet.',
      path: '/events',
    }
  }
  if (/chapter|city|cities/.test(q)) {
    const rows = await db.chapter.findMany({ where: { status: 'Active' } })
    return { text: rows.map((c) => c.name).join(', ') || 'No active chapters listed.', path: '/chapters' }
  }
  if (/initiative|program|ecosystem/.test(q)) {
    const items = await db.initiative.findMany({ where: { status: 'Published' } })
    return { text: items.map((i) => i.name).join(', ') || pages.ecosystem?.description, path: '/ecosystem' }
  }
  if (/partner|sponsor/.test(q))
    return { text: pages.partners?.description || 'Contact the partnerships team.', path: '/partners' }
  if (/join|membership|member/.test(q))
    return { text: pages.join?.description || 'Apply through the membership form.', path: '/join' }
  return best?.n
    ? { text: best.f.answer, path: '/community' }
    : { text: 'I could not find that in the published FAQs. Ask the team directly.', path: '/contact' }
}
