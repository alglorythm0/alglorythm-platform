import { canResizePoster } from '@/lib/thumbnail'
import Link from 'next/link'
import type { MediaAsset, TeamMember, Chapter } from '@prisma/client'
import { ArrowUpRight } from 'lucide-react'
import { db } from '@/lib/db'
import { content, events } from '@/lib/content'
import { joinFields } from '@/lib/submissions'
import { eventLocation, proposed } from '@/lib/text'
import { available, formFields, ist } from '@/lib/registry'
import { Form, Zoom } from './forms'
import { Orbit, Lines, Picture, Action } from './ui'
import Hero from './hero'
import { ExplodedView } from './scenes'
export async function Join({ chapter }: { chapter?: string }) {
  const chapters = await db.chapter.findMany({
    where: { status: 'Active' },
    select: { id: true, name: true },
  })
  return (
    <section className="band split" id="join">
      <h2>Membership application</h2>
      <Form
        module="communityApplication"
        list={formFields('communityApplication', await joinFields())}
        options={{ chapterId: chapters }}
        defaults={{ chapterId: chapter || '' }}
        button="Apply to join"
      />
    </section>
  )
}
export function Band({
  title,
  href,
  children,
  tone = '',
}: {
  title: string
  href?: string
  children: React.ReactNode
  tone?: string
}) {
  return (
    <section className={'band ' + tone}>
      <div className="sectionTop">
        <h2>{title}</h2>
        {href && (
          <Action href={href} style="paper">
            View all<span className="sr-only"> {title}</span>
          </Action>
        )}
      </div>
      {children}
    </section>
  )
}
export function Media({ items }: { items: MediaAsset[] }) {
  return items.length ? (
    <div className="masonry">
      {items.map((m) => (
        <article key={m.id}>
          {m.image && <Zoom src={m.image} name={m.name} />}
          <small>{m.category}</small>
          <h3>{m.name}</h3>
          <Lines>{m.description}</Lines>
          {m.website && (
            <a className="inline" href={m.website}>
              Open media ↗
            </a>
          )}
        </article>
      ))}
    </div>
  ) : (
    <p>Photos, recaps and recordings will appear here after publication.</p>
  )
}
export function Chapters({ items }: { items: Chapter[] }) {
  return items.length ? (
    items.map((c) => (
      <Link className="chapterRow" href={'/chapters/' + c.slug} key={c.id}>
        <span>
          <small>
            {c.status} / {c.state}
          </small>
          <h3>{c.name}</h3>
        </span>
        <Picture src={c.image} alt={c.name} />
        <ArrowUpRight />
      </Link>
    ))
  ) : (
    <p>No chapters listed yet.</p>
  )
}
export function Team({
  items,
}: {
  items: (TeamMember & { chapter?: { status: string; name: string } | null })[]
}) {
  return (
    <div className="roster">
      {items.map((t) => (
        <article key={t.id} className={/^(co-)?founder$/i.test(t.designation) ? 'founder' : ''}>
          {t.image ? (
            <Picture src={t.image} alt={t.name} />
          ) : (
            <div aria-hidden="true" className="initials">
              {t.name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join('')}
            </div>
          )}
          <div>
            <small>
              {t.lead ? 'Chapter lead / ' : ''}
              {t.designation} {t.chapter?.status === 'Active' && ' / ' + t.chapter.name}{' '}
              {t.department && ' / ' + t.department}
            </small>
            <h3>{t.name}</h3>
            <Lines>{t.bio}</Lines>
            {Object.entries({ LinkedIn: t.linkedin, GitHub: t.github, Portfolio: t.website }).map(
              ([label, url]) =>
                url && (
                  <a key={label} href={url} className="inline">
                    {label} ↗
                  </a>
                ),
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
export async function PartnerWork({
  home = false,
  title = 'Community partners',
}: {
  home?: boolean
  title?: string
}) {
  const [items, collaborations, recaps] = await Promise.all([
    db.partner.findMany({ where: { status: 'Confirmed', scope: 'Community' }, orderBy: { priority: 'asc' } }),
    db.eventPartner.findMany({
      where: { partner: { status: 'Confirmed' }, event: { status: 'Published', end: { lte: new Date() } } },
      include: { partner: true, event: { select: { name: true, slug: true } } },
      orderBy: { event: { start: 'desc' } },
      take: home ? 4 : undefined,
    }),
    home
      ? []
      : db.mediaAsset.findMany({
          where: { status: 'Published', category: { contains: 'recap', mode: 'insensitive' } },
          orderBy: { createdAt: 'desc' },
          take: 3,
        }),
  ])
  return (
    <>
      {(items.length > 0 || collaborations.length > 0) && (
        <Band
          title={
            home
              ? title
              : collaborations.length && items.length
                ? 'Community and event partners'
                : items.length
                  ? title
                  : 'Event partners'
          }
          href={home ? '/partners' : undefined}
        >
          <div className="logos">
            {items.map((p) => (
              <article key={p.id}>
                <Picture src={p.image} alt={p.name} />
                <small>{p.category}</small>
                <h3>{p.name}</h3>
                <Lines>{p.description}</Lines>
                {p.website && (
                  <a className="inline" href={p.website}>
                    Visit {p.name} ↗
                  </a>
                )}
              </article>
            ))}
            {collaborations.map(({ partner: p, event, category }) => (
              <article key={event.slug + p.id}>
                <Picture src={p.image} alt={p.name} />
                <small>{category}</small>
                <h3>{p.name}</h3>
                <a className="inline" href={'/events/' + event.slug}>
                  {event.name} ↗
                </a>
              </article>
            ))}
          </div>
        </Band>
      )}
      {recaps.length > 0 && (
        <Band title="Event recaps" href="/media">
          <Media items={recaps} />
        </Band>
      )}
    </>
  )
}
export function Strips({ text }: { text?: string | null }) {
  return text?.split('\n').map((s, i) => (
    <div className="strip" key={i}>
      <small>{String(i + 1).padStart(2, '0')} /</small>
      {s}
    </div>
  ))
}
export async function Home() {
  const { pages: p, settings: s } = await content()
  const [ann, stats, next, chapters, media] = await Promise.all([
    db.announcement.findMany({ where: { status: 'Published' }, orderBy: { createdAt: 'desc' }, take: 4 }),
    db.statistic.findMany({ where: { status: 'Published' }, orderBy: { priority: 'asc' } }),
    p.events
      ? events({ status: 'Published', start: { not: null }, end: { gt: new Date() } }, null, 0, false, true)
      : [],
    db.chapter.findMany({ where: { status: 'Active' }, take: 4 }),
    db.mediaAsset.findMany({ where: { status: 'Published' }, orderBy: { createdAt: 'desc' }, take: 5 }),
  ])
  return (
    <>
      <Hero
        intro={
          p.home
            ? {
                image: p.home.image,
                heading: p.home.heading,
                description: p.home.description,
                place: s.Origin,
              }
            : undefined
        }
        eventsTitle={p.events && 'Upcoming ' + (p.events.heading === 'Events' ? 'events' : p.events.heading)}
        ticker={p.ticker?.heading}
        items={next.map((e) => ({
          image: e.image,
          resize: canResizePoster(e.image),
          slug: e.slug,
          name: e.name,
          iso: e.start!.toISOString(),
          date: ist(e.start!, false),
          place: eventLocation(e).label,
          category: e.category?.name ?? null,
          open: available(e, e._count.registrations),
          tentative: proposed(e.description),
          ongoing: e.start! <= new Date(),
        }))}
      >
        {p.about && (
          <section className="band split intro">
            <div>
              <small>
                <Orbit /> About {s.Brand}
              </small>
              <h2>{p.about.heading}</h2>
            </div>
            <div>
              <Lines>{p.about.description}</Lines>
              <Action href="/about" style="paper">
                About us
              </Action>
            </div>
          </section>
        )}
      </Hero>
      {p.media && media.length > 0 && (
        <Band title={p.media.heading} href="/media">
          <Media items={media} />
        </Band>
      )}
      {p.partners && <PartnerWork home title={p.partners.heading} />}
      {ann.map((a) => (
        <div className="strip announcement" key={a.id}>
          <strong>{a.name}</strong>
          {a.description}
          {a.website && (
            <a className="inline" href={a.website}>
              Read more ↗
            </a>
          )}
        </div>
      ))}
      {p.figures && stats.length > 0 && (
        <Band title={p.figures.heading}>
          <div className="stats">
            {stats.map((t) => (
              <div key={t.id}>
                <strong>{t.value.toLocaleString('en-IN')}</strong>
                {t.name}
              </div>
            ))}
          </div>
        </Band>
      )}
      {p.why && (
        <section className="band split">
          <h2>{p.why.heading}</h2>
          <div>
            <Strips text={p.why.description} />
          </div>
        </section>
      )}
      {p.ecosystem && (
        <section className="band split dark system">
          <div>
            <h2>{p.ecosystem.heading}</h2>
            <div>
              <Lines>{p.ecosystem.description}</Lines>
              <Action href="/ecosystem" style="purple">
                Explore ecosystem
              </Action>
            </div>
          </div>
          <ExplodedView pages={p} />
        </section>
      )}
      {p.chapters && chapters.length > 0 && (
        <Band title={p.chapters.heading} href="/chapters" tone="lavender">
          <Chapters items={chapters} />
        </Band>
      )}
    </>
  )
}
