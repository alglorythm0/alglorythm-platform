import './editorial.css'
import './orbit.css'
import './events.css'
import Link from 'next/link'
import { Nav, Assistant } from '@/components/nav'
import { content } from '@/lib/content'
import { Action, Logo, Links, Lines } from '@/components/ui'
export const dynamic = 'force-dynamic'
export default async function Site({ children }: { children: React.ReactNode }) {
  const { settings, nav, pages } = await content()
  return (
    <div className="communitySite">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Nav items={nav.map(({ name, path, primary }) => ({ name, path, primary }))} settings={settings} />
      <main id="main">{children}</main>
      {pages.closing && (
        <section className="closing">
          <span className="ghost" aria-hidden="true">
            {settings.Brand}
          </span>
          <h2>{pages.closing.heading}</h2>
          <Action href="/join" style="paper">
            Join Community
          </Action>
        </section>
      )}
      <footer>
        <div>
          <Logo brand={settings.Brand} logo={settings.Logo} />
          <Lines>{settings.Footer}</Lines>
          <Lines>{settings.Contact}</Lines>
          <Links links={settings.Social} />
        </div>
        <div className="siteLinks">
          {nav.map((n) => (
            <Link key={n.id} href={n.path}>
              {n.name}
            </Link>
          ))}
        </div>
      </footer>
      {settings.Assistant && <Assistant name={settings.Assistant} />}
    </div>
  )
}
