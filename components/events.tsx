import { eventLocation, proposed, summary } from '@/lib/text'
import Link from 'next/link'
import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react'
import { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { events, PublicEvent } from '@/lib/content'
import { pub, available, eventState, ist } from '@/lib/registry'
import { Action, Picture, Orbit } from './ui'
export type Search = Record<string, string | undefined>
export function EventList({ items }: { items: PublicEvent[] }) {
  return items.length ? (
    <div className="eventList">
      {items.map((e) => {
        const open = available(e, e._count.registrations)
        const lead = summary(e.description)
        return (
          <a
            aria-label={'View event — ' + e.name}
            className={'event ' + (e.featured ? 'featured' : '')}
            href={'/events/' + e.slug}
            key={e.id}
          >
            <div className="eventArt">{e.image ? <Picture src={e.image} alt="" /> : <Orbit />}</div>
            <div>
              <small className="eventState">
                {[
                  e.featured ? 'Featured' : null,
                  e.category?.name,
                  proposed(e.description) && eventState(e) === 'Upcoming' ? 'Proposed date' : eventState(e),
                ]
                  .filter(Boolean)
                  .join(' / ')}
              </small>
              <h3>{e.name}</h3>
              <div className="metadata">
                {e.start && (
                  <time dateTime={e.start.toISOString()}>
                    <CalendarDays />
                    {ist(e.start)} IST
                  </time>
                )}
                <span>
                  <MapPin />
                  {eventLocation(e).label}
                </span>
              </div>
              {lead && <p>{lead}</p>}
              <div className="eventFoot">
                <small className={open ? 'isOpen' : ''}>
                  {open ? 'Registration open' : 'Registration closed'}
                </small>
                <strong>
                  View event <ArrowUpRight size={18} />
                </strong>
              </div>
            </div>
          </a>
        )
      })}
    </div>
  ) : (
    <div className="empty">
      <CalendarDays />
      <p>No events to show here yet.</p>
      <Action href="/join" style="paper">
        Join Community
      </Action>
    </div>
  )
}
export async function Directory({ q }: { q: Search }) {
  const now = new Date(),
    past = q.when === 'Past'
  const where: Prisma.EventWhereInput = {
    status: { in: pub },
    end: past ? { lte: now } : { gt: now },
    ...(q.when === 'Featured' ? { featured: true } : {}),
    ...(q.city ? { city: q.city } : {}),
    ...(q.chapter ? { chapter: { slug: q.chapter, status: 'Active' } } : {}),
    ...(q.category ? { categoryId: q.category } : {}),
    ...(q.q
      ? {
          OR: [
            { name: { contains: q.q, mode: 'insensitive' } },
            { description: { contains: q.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }
  const [categories, cities, chapters] = await Promise.all([
    db.eventCategory.findMany({ orderBy: { name: 'asc' } }),
    db.event.findMany({
      where: { status: { in: pub }, city: { not: null } },
      select: { city: true },
      distinct: ['city'],
    }),
    db.chapter.findMany({ where: { status: 'Active' } }),
  ])
  const page = Math.max(1, Math.min(10000, Math.floor(Number(q.page) || 1)))
  const offset = (page - 1) * 12
  let rows: PublicEvent[], total: number
  if (q.registration) {
    // Only inspect status and capacity in bounded batches. Fetch full descriptions for one page.
    const ids: string[] = []
    total = 0
    let cursor: string | undefined
    for (;;) {
      const batch: Pick<
        PublicEvent,
        'id' | 'status' | 'end' | 'deadline' | 'registration' | 'capacity' | '_count'
      >[] = await db.event.findMany({
        where,
        take: 250,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        orderBy: [{ featured: 'desc' }, { start: past ? 'desc' : 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          status: true,
          end: true,
          deadline: true,
          registration: true,
          capacity: true,
          _count: { select: { registrations: { where: { status: { not: 'Rejected' } } } } },
        },
      })
      for (const e of batch)
        if (available(e, e._count.registrations, now) === (q.registration === 'Open')) {
          if (total >= offset && ids.length < 12) ids.push(e.id)
          total++
        }
      if (batch.length < 250) break
      cursor = batch[batch.length - 1].id
    }
    rows = await events({ id: { in: ids } }, 12, 0, past)
  } else [rows, total] = await Promise.all([events(where, 12, offset, past), db.event.count({ where })])
  const filter = (name: string, label: string, opts: string[][]) => (
    <label>
      {label}
      <select name={name} defaultValue={q[name] || ''}>
        {opts.map(([v, text]) => (
          <option key={v} value={v}>
            {text || v}
          </option>
        ))}
      </select>
    </label>
  )
  const href = (n: number) =>
    '?' + new URLSearchParams({ ...q, page: String(n) } as Record<string, string>).toString()
  return (
    <section className="band directory">
      <form action="/events" className="filters">
        <label>
          Search
          <input type="search" name="q" defaultValue={q.q} placeholder="Keyword" />
        </label>
        {filter('when', 'Schedule', [['Upcoming'], ['Past'], ['Featured']])}
        {filter('category', 'Category', [['', 'All categories'], ...categories.map((c) => [c.id, c.name])])}
        {filter('city', 'City', [['', 'All cities'], ...cities.map((c) => [c.city!])])}
        {filter('chapter', 'Chapter', [['', 'All chapters'], ...chapters.map((c) => [c.slug, c.name])])}
        {filter('registration', 'Registration', [['', 'All'], ['Open'], ['Closed']])}
        <button className="btn ink">Apply</button>
        <Link href="/events" className="inline">
          Reset
        </Link>
      </form>
      <h2>{past ? 'Past events' : q.when === 'Featured' ? 'Featured events' : 'Upcoming events'}</h2>
      <EventList items={rows} />
      <div className="actions">
        {page > 1 && (
          <Link className="inline" href={href(page - 1)}>
            ← Previous
          </Link>
        )}
        {offset + 12 < total && (
          <Link className="inline" href={href(page + 1)}>
            Next →
          </Link>
        )}
      </div>
    </section>
  )
}
