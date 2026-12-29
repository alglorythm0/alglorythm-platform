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
  Pause,
  Play,
} from 'lucide-react'
import { Action, Orbit } from './ui'

export type Stop = {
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

// Both the glass rail and its HTML stops share a single coordinate system.
const tilt = -19
function point(fraction: number) {
  const a = ((158 - fraction * 154) * Math.PI) / 180,
    angle = (tilt * Math.PI) / 180
  const x = 392 * Math.cos(a),
    y = 116 * Math.sin(a)
  return {
    left: (400 + x * Math.cos(angle) - y * Math.sin(angle)) / 8 + '%',
    top: (290 + x * Math.sin(angle) + y * Math.cos(angle)) / 5 + '%',
  }
}
function Rail({ front = false }: { front?: boolean }) {
  const id = front ? 'near' : 'far'
  return (
    <svg aria-hidden="true" viewBox="0 0 800 500" className={'rail ' + id}>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#541184" />
          <stop offset=".16" stopColor="#804ac6" />
          <stop offset=".37" stopColor="#a665f7" />
          <stop offset=".64" stopColor="#7013bd" />
          <stop offset=".88" stopColor="#a15aee" />
          <stop offset="1" stopColor="#5c0e9a" />
        </linearGradient>
      </defs>
      <g transform={'rotate(' + tilt + ' 400 290)'} fill="none">
        {[
          ['#531484', 13, 1],
          ['url(#' + id + ')', 11, 0],
          ['#e7bcff', 2, -3],
        ].map(([color, width, y]) => (
          <path
            key={color}
            transform={'translate(0 ' + y + ')'}
            d={front ? 'M8 290 A392 116 0 0 0 792 290' : 'M8 290 A392 116 0 0 1 792 290'}
            stroke={String(color)}
            strokeWidth={width}
          />
        ))}
      </g>
    </svg>
  )
}
function EventOrbit({
  items,
  index,
  select,
  visible,
  image,
}: {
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
      <div className="miniature">
        <Rail />
        {image ? (
          <img width={1536} height={1024} src={image} alt="Community artwork" fetchPriority="high" />
        ) : (
          <Image
            src="/delhi-model.webp"
            alt="A miniature of India Gate, Qutub Minar and the Lotus Temple in Delhi"
            width={1536}
            height={1024}
            preload
            fetchPriority="high"
            sizes="(max-width: 720px) 72vw, (max-width: 940px) 44vw, 37vw"
          />
        )}
        <Rail front />
        {group.map((e, i) => (
          <button
            key={e.slug}
            type="button"
            className="node"
            style={point(group.length === 1 ? 0.34 : i / (group.length - 1))}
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
      {visible &&
        (current ? (
          <div className="selection">
            {items.length > 1 && (
              <button aria-label="Previous event" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
            )}
            <div className="selectionCopy" id="chosenEvent" aria-live="polite" aria-atomic="true">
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
  )
}

export default function Hero({
  intro,
  eventsTitle,
  items,
  ticker,
}: {
  intro?: Introduction
  eventsTitle?: string
  items: Stop[]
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
                <span key={i}>{line}</span>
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
            image={intro.image}
            items={filtered}
            index={index}
            select={(i) => choose(filtered[i].slug)}
            visible={!!eventsTitle}
          />
        </section>
      )}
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
              <article className="listing" key={e.slug}>
                <time dateTime={e.iso}>
                  {e.tentative && <small>Proposed</small>}
                  {e.date}
                </time>
                <div>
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
