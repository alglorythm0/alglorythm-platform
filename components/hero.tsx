'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  MapPin,
  ChevronRight,
  ChevronLeft,
  ArrowDown,
  Pause,
  Play,
} from 'lucide-react'
import { Action, Orbit } from './ui'

export type Stop = {
  resize: boolean
  image?: string | null
  slug: string
  name: string
  iso: string
  date: string
  place: string
  category: string | null
  open: boolean
  tentative: boolean
  ongoing: boolean
}
type Introduction = { image?: string | null; heading: string; description?: string | null; place: string }

// Positions follow the front edge of the illustrated orbit in image coordinates.
function point(t: number, custom: boolean) {
  if (custom) return { left: 32 + 39 * t + '%', top: '88%' }
  const path = [
    [33, 65],
    [38, 67],
    [44, 65.8],
    [52, 61.6],
    [60, 54.7],
    [68, 45],
    [74, 36],
    [77, 29],
  ]
  const u = t * (path.length - 1),
    i = Math.min(Math.floor(u), path.length - 2)
  const at = (axis: number) => path[i][axis] + (path[i + 1][axis] - path[i][axis]) * (u - i) + '%'
  return { left: at(0), top: at(1) }
}
function EventThumbnail({ item, selected = false }: { item: Stop; selected?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!item.image) return null
  return (
    <Image
      src={item.image}
      alt=""
      width={128}
      height={128}
      className={selected ? 'thumbnail' : undefined}
      unoptimized={!item.resize || failed}
      onError={() => setFailed(true)}
      loading="lazy"
      fetchPriority="low"
    />
  )
}
function EventOrbit({
  items,
  index,
  select,
  visible,
  image,
  scroll,
}: {
  scroll: boolean
  image?: string | null
  items: Stop[]
  index: number
  select: (index: number) => void
  visible: boolean
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const current = items[index]
  const move = (n: number) => select((index + n + items.length) % items.length)
  // Limit each arc to five large touch targets. Arrows also reach subsequent groups.
  const start = Math.floor(index / 5) * 5
  const group = items.slice(start, start + 5)
  return (
    <div className="delhi" role="group" aria-label="Explore events">
      <div className="camera">
        <div className={'miniature' + (image ? ' custom' : '')}>
          {image ? (
            <img width={1536} height={1024} src={image} alt="Community artwork" fetchPriority="high" />
          ) : (
            <Image
              src="/orbit-night.webp"
              alt="Chrome AG monogram and violet orbit over a stylized Delhi skyline"
              width={1672}
              height={941}
              preload
              fetchPriority="high"
              sizes="(max-width: 760px) 144vw, (max-width: 2100px) 79vw, 1680px"
            />
          )}

          {group.map((e, i) => (
            <button
              key={e.slug}
              type="button"
              className="node"
              style={point(group.length === 1 ? 0.34 : i / (group.length - 1), !!image)}
              ref={(el) => {
                refs.current[i] = el
              }}
              aria-label={'Select ' + e.name}
              aria-pressed={start + i === index}
              aria-controls="chosenEvent"
              title={e.name}
              onClick={() => select(start + i)}
              onKeyDown={(event) => {
                const key = event.key
                const to =
                  key === 'ArrowRight'
                    ? start + i + 1
                    : key === 'ArrowLeft'
                      ? start + i - 1
                      : key === 'Home'
                        ? 0
                        : key === 'End'
                          ? items.length - 1
                          : null
                if (to === null) return
                event.preventDefault()
                const next = (to + items.length) % items.length
                select(next)
                requestAnimationFrame(() => refs.current[next % 5]?.focus())
              }}
            >
              <span />
            </button>
          ))}
        </div>
      </div>
      <div className="flightDeck">
        {scroll && (
          <a className="scrollCue" href="#scheduleHeading">
            <ArrowDown size={16} />
            Scroll to explore
          </a>
        )}
        {visible &&
          (current ? (
            <div className="selection">
              <span className="eyebrow nextUp">
                <i />
                {current.ongoing ? 'Ongoing' : index === 0 ? 'Up next' : 'Upcoming'}
              </span>
              {items.length > 1 && (
                <button aria-label="Previous event" onClick={() => move(-1)}>
                  <ChevronLeft />
                </button>
              )}
              <div className="selectionCopy" id="chosenEvent" aria-live="polite" aria-atomic="true">
                <EventThumbnail key={current.slug + '-thumbnail'} item={current} selected />
                <div className="selectionTitle" key={current.slug}>
                  <strong>{current.name}</strong>
                  <div className="selectionMeta">
                    <time dateTime={current.iso}>
                      <CalendarDays />
                      {current.tentative ? 'Proposed · ' : ''}
                      {current.date}
                    </time>
                    <span>
                      <MapPin />
                      {current.place}
                    </span>
                  </div>
                </div>
                <a href={'/events/' + current.slug} aria-label={'View event — ' + current.name}>
                  View event <ArrowUpRight size={17} />
                </a>
              </div>
              {items.length > 1 && (
                <button aria-label="Next event" onClick={() => move(1)}>
                  <ChevronRight />
                </button>
              )}
            </div>
          ) : (
            <Link className="history" href="/events?when=Past">
              Explore past events <ArrowRight />
            </Link>
          ))}
      </div>
    </div>
  )
}

export default function Hero({
  intro,
  eventsTitle,
  items,
  ticker,
  children,
}: {
  intro?: Introduction
  eventsTitle?: string
  items: Stop[]
  children?: React.ReactNode
  ticker?: string
}) {
  const [category, filter] = useState<string | null>(null)
  const [slug, choose] = useState('')
  const [paused, pause] = useState(false)
  const categories = Array.from(new Set(items.flatMap((e) => (e.category ? [e.category] : []))))
  const filtered = category ? items.filter((e) => e.category === category) : items
  const index = Math.max(
    0,
    filtered.findIndex((e) => e.slug === slug),
  )
  return (
    <>
      {intro && (
        <section className="showcase">
          <div className="manifesto">
            {intro.place && (
              <div className="city">
                <MapPin size={16} />
                {intro.place}
              </div>
            )}
            <h1>
              {intro.heading.split('\n').map((line, i) => (
                <span key={i}>
                  <b>
                    {line.endsWith('.') ? (
                      <>
                        {line.slice(0, -1)}
                        <em>.</em>
                      </>
                    ) : (
                      line
                    )}
                  </b>
                </span>
              ))}
            </h1>
            <p>{intro.description}</p>
            <div className="actions">
              <Action href="/events" style="purple" right>
                Explore Events
              </Action>
              <Link href="/join" className="btn paper">
                Join Community
              </Link>
            </div>
            <Link href="/partners#inquire" className="supportLink">
              Partner With Us <ArrowUpRight size={17} />
            </Link>
          </div>
          <EventOrbit
            scroll={!!eventsTitle && !!items.length}
            image={intro.image}
            items={filtered}
            index={index}
            select={(i) => choose(filtered[i].slug)}
            visible={!!eventsTitle}
          />
        </section>
      )}
      {children}
      {eventsTitle && items.length > 0 && (
        <section className="calendar" aria-labelledby="scheduleHeading">
          <div className="scheduleTop">
            <h2 id="scheduleHeading">{eventsTitle}</h2>
            <Link href="/events">
              All events <ArrowUpRight size={19} />
            </Link>
          </div>
          {categories.length > 0 && (
            <div className="categoryBar" role="group" aria-label="Filter upcoming events">
              {[null, ...categories].map((c) => (
                <button
                  type="button"
                  key={c ?? ''}
                  aria-pressed={category === c}
                  aria-controls="calendarRows"
                  onClick={() => {
                    filter(c)
                    choose('')
                  }}
                >
                  {c ?? 'All'}
                </button>
              ))}
            </div>
          )}
          <div id="calendarRows" aria-live="polite">
            {filtered.slice(0, 5).map((e) => (
              <article className={'listing' + (e.image ? ' withArt' : '')} key={e.slug}>
                <time dateTime={e.iso}>
                  {e.tentative && <small>Proposed</small>}
                  {e.date}
                </time>
                <EventThumbnail item={e} />
                <div className="listingTitle">
                  <h3>{e.name}</h3>
                  <p>
                    {e.place}
                    {e.category ? ' · ' + e.category : ''}
                  </p>
                </div>
                <span className={e.open ? 'accepting' : ''}>
                  {e.ongoing ? 'Ongoing · ' : ''}
                  {e.open ? 'Registration open' : 'Registration closed'}
                </span>
                <a aria-label={'View event — ' + e.name} href={'/events/' + e.slug}>
                  View event <ArrowUpRight size={18} />
                </a>
              </article>
            ))}
          </div>
          {filtered.length > 5 && (
            <Action href="/events" style="paper">
              Browse all events
            </Action>
          )}
        </section>
      )}
      {!intro && eventsTitle && !items.length && (
        <section className="band">
          <Action href="/events?when=Past">Explore past events</Action>
        </section>
      )}
      {ticker && (
        <div className={'ticker' + (paused ? ' paused' : '')}>
          <div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} aria-hidden={i !== 0}>
                {ticker.split('\n').map((s, j) => (
                  <span key={j}>
                    <Orbit />
                    {s}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <button
            aria-label={paused ? 'Resume animations' : 'Pause animations'}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      )}
    </>
  )
}
