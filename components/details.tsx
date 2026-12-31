import { Backdrop } from './scenes'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { db } from '@/lib/db'
import { origin } from '@/lib/db'
import Link from 'next/link'
import { ArrowLeft, CalendarDays, MapPin, Users, Clock3 } from 'lucide-react'
import { eventLocation, meaningful, proposed, summary } from '@/lib/text'
import { Prose } from './markdown'
import { content, eventSelect, events } from '@/lib/content'
import { pub, ist, available, eventState, formFields } from '@/lib/registry'
import { Band, Team, Media } from './sections'
import { EventList } from './events'
import { Form } from './forms'
import { Action, Lines, Picture, Links } from './ui'
import { Share } from './nav'
export async function Schema({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      nonce={(await headers()).get('x-nonce') || undefined}
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c'),
      }}
    />
  )
}
export const getEvent = cache(async (slug: string) => {
  const e = await db.event.findFirst({
    where: { slug, status: { in: pub } },
    select: {
      ...eventSelect,
      prize: true,
      eligibility: true,
      rules: true,
      problems: true,
      contact: true,
      agenda: { orderBy: { time: 'asc' } },
      speakers: true,
      partners: { where: { partner: { status: 'Confirmed' } }, include: { partner: true } },
      faqs: { where: { status: 'Published' } },
      gallery: { where: { media: { status: 'Published' } }, include: { media: true } },
    },
  })
  if (!e) notFound()
  return e
})
export function Faqs({ items }: { items: { id: string; name: string; answer: string }[] }) {
  return items.length ? (
    <Band title="FAQs">
      {items.map((f) => (
        <details key={f.id}>
          <summary>{f.name}</summary>
          <Lines>{f.answer}</Lines>
        </details>
      ))}
    </Band>
  ) : null
}
export async function EventPage({ slug }: { slug: string }) {
  const [e, { settings }] = await Promise.all([getEvent(slug), content()])
  const state = eventState(e),
    tentative = proposed(e.description)
  const location = eventLocation(e)
  const url = origin() + '/events/' + e.slug
  const registration = e.registration === 'External' ? e.registerUrl : '#register'
  const open = available(e, e._count.registrations) && !!registration
  const eligibility = meaningful(e.eligibility)
  const time = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' })
  const day = (d: Date) =>
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long' }).format(d)
  const chapter = e.chapter?.status === 'Active' ? e.chapter : null
  const organizer = { '@type': 'Organization', name: settings.Brand, url: origin() }
  const status = e.status === 'Published' ? (tentative ? undefined : 'Scheduled') : e.status
  return (
    <>
      <Schema
        data={{
          '@type': 'Event',
          name: e.name,
          url,
          organizer,
          startDate: e.start,
          endDate: e.end,
          description: summary(e.description),
          image: e.image ? new URL(e.image, origin()).href : undefined,
          eventStatus: status ? 'https://schema.org/Event' + status : undefined,
          location:
            location.venue || location.city
              ? {
                  '@type': 'Place',
                  name: location.venue || location.city,
                  address:
                    location.venue && location.city
                      ? { '@type': 'PostalAddress', addressLocality: location.city }
                      : undefined,
                }
              : undefined,
          audience: eligibility ? { '@type': 'Audience', audienceType: summary(eligibility) } : undefined,
          potentialAction: open
            ? {
                '@type': 'RegisterAction',
                target: new URL(registration!, url).href,
                endTime: e.deadline || undefined,
              }
            : undefined,
        }}
      />
      <section className={'brief gridpaper' + (e.image ? '' : ' textOnly')}>
        <Backdrop art={e.image} />
        <div className="briefInfo">
          <Link href="/events" className="backLink">
            <ArrowLeft size={16} /> All events
          </Link>
          <div className="byline">
            <small>{e.category?.name}</small>
            <small className="stamp">
              {state}
              {tentative ? ' · Proposed date' : ''}
            </small>
          </div>
          <h1>{e.name}</h1>
          <p className="organizer">
            Organised by <strong>{settings.Brand}</strong>
            {chapter && (
              <>
                {' '}
                /{' '}
                <Link className="chapterLink" href={'/chapters/' + chapter.slug}>
                  {chapter.name}
                </Link>
              </>
            )}
          </p>
          <dl className="eventFacts">
            {e.start && e.end && (
              <div>
                <dt>
                  <CalendarDays />
                  {tentative ? 'Proposed' : 'When'}
                </dt>
                <dd>
                  <time dateTime={e.start.toISOString()}>
                    <span className="eventDay">{day(e.start)}</span> {time.format(e.start)}
                  </time>{' '}
                  –{' '}
                  <time dateTime={e.end.toISOString()}>
                    {day(e.start) !== day(e.end) && day(e.end) + ' · '}
                    {time.format(e.end)}
                  </time>{' '}
                  IST
                </dd>
              </div>
            )}
            <div>
              <dt>
                <MapPin />
                Where
              </dt>
              <dd>{location.label}</dd>
            </div>
            {eligibility && (
              <div>
                <dt>
                  <Users />
                  Eligibility
                </dt>
                <dd>
                  <Prose text={eligibility} />
                </dd>
              </div>
            )}
            {e.deadline && (
              <div>
                <dt>
                  <Clock3 />
                  Deadline
                </dt>
                <dd>
                  <time dateTime={e.deadline.toISOString()}>
                    <span className="eventDay">{ist(e.deadline, false)}</span> {time.format(e.deadline)} IST
                  </time>
                </dd>
              </div>
            )}
          </dl>
          <div className="availability">
            <small className={open ? 'isOpen' : ''}>
              {open ? 'Registration open' : 'Registration closed'}
            </small>
            {e.capacity && <span>Capacity {e.capacity}</span>}
          </div>
          <div className="actions">
            {open && (
              <Action href={registration!} style="purple">
                Register
              </Action>
            )}
            <Share />
          </div>
        </div>
        {e.image && (
          <div className="artFrame">
            <img
              src={e.image}
              alt={e.name + ' event poster'}
              fetchPriority="high"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
      </section>
      {e.description && (
        <article className="band story">
          <Prose text={e.description} />
        </article>
      )}
      {e.agenda.length > 0 && (
        <Band title="Agenda" tone="agenda">
          {e.agenda.map((a) => (
            <div key={a.id} className="strip">
              <small>{ist(a.time)} IST</small>
              {a.name}
              {a.description && <Prose text={a.description} />}
            </div>
          ))}
        </Band>
      )}
      {e.speakers.length > 0 && (
        <Band title="People" tone="lavender">
          <div className="logos">
            {e.speakers.map((s) => (
              <article key={s.id}>
                <Picture src={s.image} alt={s.name} />
                <small>{s.kind}</small>
                <h3>{s.name}</h3>
                <Lines>{s.bio}</Lines>
                {s.website && (
                  <a href={s.website} className="inline">
                    Profile ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        </Band>
      )}
      {Object.entries({
        'Prize pool': e.prize,
        Rules: e.rules,
        'Problem statements': e.problems,
        Contact: e.contact,
      }).map(
        ([title, text]) =>
          meaningful(text) && (
            <section className="split band" key={title}>
              <h2>{title}</h2>
              <Prose text={text!} />
            </section>
          ),
      )}
      {e.partners.length > 0 && (
        <Band title="Event partners">
          <div className="logos">
            {e.partners.map(({ partner: p, category }) => (
              <article key={p.id}>
                <small>{category}</small>
                <Picture src={p.image} alt={p.name} />
                <h3>{p.name}</h3>
                {p.website && (
                  <a href={p.website} className="inline">
                    Website ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        </Band>
      )}
      <Faqs items={e.faqs} />
      {open && e.registration === 'Internal' && (
        <section id="register" className="split band lavender">
          <h2>Register</h2>
          <Form
            list={formFields('eventRegistration', '')}
            module="eventRegistration"
            defaults={{ eventId: e.id }}
            button="Register"
          />
        </section>
      )}
      {e.gallery.length > 0 && (
        <Band title="Gallery">
          <Media items={e.gallery.map((g) => g.media)} />
        </Band>
      )}
    </>
  )
}
export const getChapter = cache(async (slug: string) => {
  const c = await db.chapter.findFirst({
    where: { slug, status: { in: ['Active', 'Upcoming'] } },
    include: { team: { where: { active: true }, orderBy: [{ lead: 'desc' }, { priority: 'asc' }] } },
  })
  if (!c) notFound()
  return c
})
export async function ChapterPage({ slug }: { slug: string }) {
  const c = await getChapter(slug),
    active = c.status === 'Active'
  const where = { chapterId: c.id, status: { in: pub } },
    now = new Date()
  const [next, past, count] = await Promise.all([
    events({ ...where, end: { gt: now } }),
    events({ ...where, end: { lte: now } }, 6, 0, true),
    db.event.count({ where: { ...where, status: 'Published', end: { lte: now } } }),
  ])
  return (
    <>
      <section className="detail band gridpaper">
        <small>
          {c.status} / {c.city} / {c.state}
        </small>
        <h1>{c.name}</h1>
        <Backdrop art={c.image} alt={c.name} delhi={slug === 'delhi-ncr'} />
        <Lines>{c.description}</Lines>
        <Lines>{c.activities}</Lines>
        {active && (
          <Action href={'/join?chapter=' + c.id} style="purple">
            Join chapter
          </Action>
        )}
        <Lines>{c.contact}</Lines>
        <Links links={c.social} />
      </section>
      {active && (
        <>
          <section className="band stats lavender">
            <div>
              <strong>{count}</strong>Completed events
            </div>
            <div>
              <strong>{c.team.length}</strong>Chapter team
            </div>
          </section>
          {c.team.length > 0 && (
            <Band title="Chapter team">
              <Team items={c.team} />
            </Band>
          )}
          <Band title="Upcoming events" href={'/events?chapter=' + slug}>
            <EventList items={next} />
          </Band>
          <Band title="Past events" href={'/events?when=Past&chapter=' + slug}>
            <EventList items={past} />
          </Band>
        </>
      )}
    </>
  )
}
