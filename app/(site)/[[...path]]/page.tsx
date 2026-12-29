import Image from 'next/image'
import { summary } from '@/lib/text'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { db, origin } from '@/lib/db'
import { content } from '@/lib/content'
import { formFields, ist, paths } from '@/lib/registry'
import { Action, Picture, Lines, Orbit } from '@/components/ui'
import { Band, Chapters, Home, Join, Media, PartnerWork, Strips, Team } from '@/components/sections'
import { Directory, Search } from '@/components/events'
import { Form, Zoom } from '@/components/forms'
import { ChapterPage, EventPage, getEvent, getChapter, Faqs, Schema } from '@/components/details'
type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<Search> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path = [] } = await params,
    [key = 'home', slug] = path
  const { pages, settings: s } = await content()
  const p = pages[key],
    detail = slug
      ? key === 'events'
        ? await getEvent(slug)
        : key === 'chapters'
          ? await getChapter(slug)
          : null
      : null
  const subject =
    detail?.name ||
    summary(
      p?.seoTitle || (key === 'home' ? [s.Tagline, s.Origin].filter(Boolean).join(' · ') : p?.heading || key),
      85,
    )
  const title = subject + ' | ' + s.Brand
  const description = summary(detail?.description || p?.seoDescription || p?.description) || title
  const url = '/' + path.join('/'),
    images = [
      {
        url: new URL(detail?.image || p?.image || '/delhi-model.webp', origin()).href,
        alt: detail?.image ? detail.name + ' artwork' : subject,
      },
    ]
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL!),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images, type: 'website', siteName: s.Brand, locale: 'en_IN' },
    twitter: { card: 'summary_large_image', images, title, description },
  }
}
export default async function Page({ params, searchParams }: Props) {
  const { path = [] } = await params,
    [key = 'home', slug] = path
  if (
    path.length > 2 ||
    (!paths.includes('/' + key) && path.length) ||
    (slug && !['events', 'chapters'].includes(key))
  )
    notFound()
  const { pages, settings: s } = await content(),
    p = pages[key]
  const q = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => typeof v === 'string'))
  if (key === 'home')
    return (
      <>
        <Schema
          data={{
            '@type': 'Organization',
            name: s.Brand,
            url: origin(),
            logo: new URL(s.Logo || '/alglorythm-logo.jpg', origin()).href,
          }}
        />
        <Home />
      </>
    )
  const detail = slug ? (key === 'events' ? await getEvent(slug) : await getChapter(slug)) : null
  const crumbs = ['', ...path].map((v, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: i === 2 ? detail!.name : i === 1 ? p?.heading || v : 'Home',
    item: origin() + '/' + path.slice(0, i).join('/'),
  }))
  return (
    <>
      <Schema data={{ '@type': 'BreadcrumbList', itemListElement: crumbs }} />
      {slug ? (
        key === 'events' ? (
          <EventPage slug={slug} />
        ) : (
          <ChapterPage slug={slug} />
        )
      ) : (
        <>
          <section className={'pageHead gridpaper mast-' + key}>
            <small>
              {s.Brand} / {key}
            </small>
            <h1>{p?.heading || key}</h1>
            <Lines>{p?.description}</Lines>
            {!p?.image &&
              (['chapters', 'team', 'partners', 'events'].includes(key) ? (
                <div className="landmark" aria-hidden>
                  <Orbit />
                  <Image
                    alt=""
                    sizes="(max-width:720px) 64vw, 36vw"
                    width={1536}
                    height={1024}
                    src="/delhi-model.webp"
                    loading="lazy"
                  />
                </div>
              ) : (
                <Orbit />
              ))}
            {p?.image && <Picture src={p.image} alt={p.heading} />}
            {key === 'partners' && (
              <Action href="#inquire" style="purple">
                Partner With Us
              </Action>
            )}
            {key === 'community' && (
              <Action href="#join" style="purple">
                Join Community
              </Action>
            )}
          </section>
          <Body page={key} q={q} />
        </>
      )}
    </>
  )
}
async function Body({ page, q }: { page: string; q: Search }) {
  const { pages: p } = await content()
  switch (page) {
    case 'events':
      return <Directory q={q} />
    case 'about':
    case 'community':
      return (
        <>
          {p.values && (
            <section className="band split">
              <h2>{p.values.heading}</h2>
              <div>
                <Strips text={p.values.description} />
              </div>
            </section>
          )}
          {p.why && (
            <Band title={p.why.heading} tone="lavender">
              <Strips text={p.why.description} />
              <div className="actions">
                <Action href="/ecosystem">Initiatives</Action>
                <Action href="/projects" style="paper">
                  Open source
                </Action>
                <Action href="/careers" style="paper">
                  Volunteer & lead
                </Action>
              </div>
            </Band>
          )}
          <Faqs items={await db.fAQ.findMany({ where: { status: 'Published', eventId: null } })} />
          {page === 'community' ? (
            <Join />
          ) : (
            <Band title="Meet the community">
              <Action href="/team" style="purple">
                Our team
              </Action>
            </Band>
          )}
        </>
      )
    case 'join':
      return <Join chapter={q.chapter} />
    case 'chapters':
      return (
        <section className="band">
          <Chapters
            items={await db.chapter.findMany({
              where: { status: { in: ['Active', 'Upcoming'] } },
              orderBy: { status: 'asc' },
            })}
          />
        </section>
      )
    case 'team':
      return (
        <section className="band">
          <Team
            items={await db.teamMember.findMany({
              where: { active: true },
              include: { chapter: { select: { name: true, status: true } } },
              orderBy: { priority: 'asc' },
            })}
          />
        </section>
      )
    case 'partners': {
      const packages = await db.package.findMany({ where: { status: 'Published' } })
      return (
        <>
          <PartnerWork />
          {packages.length > 0 && (
            <Band title="Sponsorship packages">
              {packages.map((v) => (
                <article key={v.id}>
                  <h3>{v.name}</h3>
                  <Lines>{v.description}</Lines>
                  {v.brochure && (
                    <a href={v.brochure} download className="inline">
                      Download brochure ↗
                    </a>
                  )}
                </article>
              ))}
            </Band>
          )}
          <section className="band split lavender" id="inquire">
            <h2>Partnership inquiry</h2>
            <Form
              module="sponsorshipInquiry"
              list={formFields('sponsorshipInquiry', '')}
              button="Send inquiry"
            />
          </section>
        </>
      )
    }
    case 'careers': {
      const openings = await db.recruitmentOpening.findMany({
        where: { status: 'Published' },
        orderBy: { deadline: 'desc' },
      })
      return (
        <section className="band">
          {openings.length ? (
            openings.map((r) => (
              <details key={r.id}>
                <summary>
                  {r.name} · {r.location}
                </summary>
                <Lines>{r.description}</Lines>
                <h3>Requirements</h3>
                <Lines>{r.requirements}</Lines>
                <h3>Responsibilities</h3>
                <Lines>{r.responsibilities}</Lines>
                <p>Deadline · {ist(r.deadline)} IST</p>
                {r.open && r.deadline > new Date() ? (
                  <Form
                    module="recruitmentApplication"
                    defaults={{ openingId: r.id }}
                    list={formFields('recruitmentApplication', '')}
                    button="Apply"
                  />
                ) : (
                  <strong>Applications closed</strong>
                )}
              </details>
            ))
          ) : (
            <p>There are no openings listed right now.</p>
          )}
        </section>
      )
    }
    case 'media':
      return (
        <section className="band">
          <Media
            items={await db.mediaAsset.findMany({
              where: { status: 'Published' },
              orderBy: { createdAt: 'desc' },
            })}
          />
        </section>
      )
    case 'contact':
      return (
        <section className="band split">
          <h2>Write to us</h2>
          <Form module="contactInquiry" list={formFields('contactInquiry', '')} button="Send message" />
        </section>
      )
    case 'verify':
      return (
        <section className="band">
          <Form module="verify" button="Verify certificate" />
        </section>
      )
    case 'projects':
    case 'ecosystem': {
      const projects = page === 'projects'
      const rows: (import('@prisma/client').Project | import('@prisma/client').Initiative)[] = projects
        ? await db.project.findMany({ where: { status: 'Published' } })
        : await db.initiative.findMany({ where: { status: 'Published' } })
      return (
        <section className="band">
          {rows.length ? (
            rows.map((r) => (
              <article className="work" key={r.id}>
                <small>{r.category}</small>
                <h2>{r.name}</h2>
                <Picture src={r.image} alt={r.name} />
                <Lines>{r.description}</Lines>
                {'stack' in r && (
                  <>
                    <p>
                      {r.stage} / {r.stack}
                    </p>
                    <p>Contributors · {r.contributors}</p>
                    {r.images?.split(/\r?\n/).map((src) => (
                      <Zoom key={src} src={src} name={r.name} />
                    ))}
                    {r.github && (
                      <a href={r.github} className="inline">
                        GitHub ↗
                      </a>
                    )}
                  </>
                )}
                {r.website && (
                  <a href={r.website} className="inline">
                    {projects ? 'Live demo' : 'Explore'} ↗
                  </a>
                )}
              </article>
            ))
          ) : (
            <p>No {projects ? 'projects' : 'initiatives'} have been published yet.</p>
          )}
          <Action href={projects ? '/join' : '/projects'} style="purple">
            {projects ? 'Find collaborators' : 'Explore projects'}
          </Action>
        </section>
      )
    }
    default:
      notFound()
  }
}
