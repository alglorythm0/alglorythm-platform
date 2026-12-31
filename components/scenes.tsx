import Link from 'next/link'
import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'

// Keep the whole composition server-rendered. Motion is an enhancement on view timelines.
export function Backdrop({
  art,
  delhi = false,
  alt = '',
}: {
  art?: string | null
  delhi?: boolean
  alt?: string
}) {
  return (
    <div className="backdrop">
      {art ? (
        <img src={art} alt={alt} fetchPriority="high" referrerPolicy="no-referrer" />
      ) : delhi ? (
        <Image src="/delhi-night.webp" width={1983} height={793} alt="" unoptimized fetchPriority="high" />
      ) : (
        <div className="lens" aria-hidden="true">
          <svg viewBox="0 0 300 200" className="orbitMark" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="alloy" x1="0" y1="0" x2="1" y2=".5">
                <stop stopColor="#332650" />
                <stop offset=".43" stopColor="#9570ed" />
                <stop offset=".62" stopColor="#f0e7ff" />
                <stop offset=".77" stopColor="#7a3dda" />
                <stop offset="1" stopColor="#311b60" />
              </linearGradient>
            </defs>
            {Array.from({ length: 36 }, (_, n) => (
              <ellipse
                key={n}
                cx="150"
                cy="100"
                rx="139"
                ry={42 + n * 0.7}
                transform={'rotate(' + (-36 + n * 0.96) + ' 150 100)'}
                stroke="url(#alloy)"
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  )
}
export function ExplodedView({ pages }: { pages: Record<string, { heading: string }> }) {
  const entries = ['events', 'projects', 'chapters', 'partners'].filter((key) => pages[key])
  if (!entries.length) return null
  return (
    <div className="assembly">
      {entries.map((key, i) => (
        <Link href={'/' + key} key={key} className="plane">
          <svg viewBox="0 0 270 76" aria-hidden="true">
            <ellipse cx="135" cy="40" rx="130" ry="30" stroke="currentColor" strokeWidth="4" fill="#100d18" />
            <ellipse cx="135" cy="36" rx="130" ry="30" stroke="currentColor" fill="#24193b" />
            <ellipse cx="135" cy="36" rx="93" ry="20" stroke="currentColor" fill="#09070e" />
            <ellipse cx="135" cy="36" rx="41" ry="9" fill="currentColor" />
          </svg>
          <span>
            <small>{String(i + 1).padStart(2, '0')}</small>
            {pages[key].heading}
            <ArrowUpRight size={18} />
          </span>
        </Link>
      ))}
    </div>
  )
}
