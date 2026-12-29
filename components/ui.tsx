import Link from 'next/link'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
const artwork = '/alglorythm-logo.jpg'
export function Logo({ brand, logo, stacked = false }: { brand: string; logo?: string; stacked?: boolean }) {
  const custom = logo && !logo.endsWith(artwork)
  return (
    <Link className={'logo' + (stacked ? ' stacked' : '')} href="/" aria-label={brand + ' home'}>
      {custom ? (
        <>
          <img src={logo} alt="" />
          {brand}
        </>
      ) : stacked ? (
        <svg viewBox="190 250 644 410" aria-hidden="true" className="logoArt">
          <image href={artwork} width="1024" height="1024" />
        </svg>
      ) : (
        <svg viewBox="0 0 1000 210" aria-hidden="true" className="logoArt">
          {/* Two windows onto the same original square artwork keep the wordmark legible in short headers. */}
          <svg viewBox="326 257 372 267" width="288" height="210" overflow="hidden">
            <image href={artwork} width="1024" height="1024" />
          </svg>
          <svg viewBox="198 535 628 116" x="302" y="48" width="698" height="129" overflow="hidden">
            <image href={artwork} width="1024" height="1024" />
          </svg>
        </svg>
      )}
    </Link>
  )
}
export function Action({
  href,
  children,
  style = 'ink',
  right = false,
}: {
  href: string
  children: React.ReactNode
  style?: string
  right?: boolean
}) {
  return (
    <Link className={'btn ' + style} href={href}>
      {children}
      {right ? <ArrowRight /> : <ArrowUpRight />}
    </Link>
  )
}
export function Orbit() {
  return (
    <svg
      viewBox="0 0 110 85"
      className="orbitMark"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={5}
    >
      <g transform="rotate(-22 55 42)">
        <ellipse cx={55} cy={42} rx={53} ry={17} />
        <circle cx={55} cy={42} r={30} />
        <circle cx={94} cy={54} r={6} fill="currentColor" />
      </g>
    </svg>
  )
}
export function Picture({ src, alt }: { src?: string | null; alt: string }) {
  return src ? <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" /> : null
}
export function Lines({ children }: { children?: string | null }) {
  return children ? <p className="lines">{children}</p> : null
}
export function Links({ links }: { links?: string | null }) {
  return links
    ?.trim()
    .split(/\r?\n/)
    .map((l, i) => (
      <a className="inline" key={i} href={l} rel="noreferrer">
        {new URL(l).hostname} ↗
      </a>
    ))
}
