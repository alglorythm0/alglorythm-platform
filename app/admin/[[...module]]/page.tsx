import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { content } from '@/lib/content'
import { can, current } from '@/lib/auth'
import { list, metrics } from '@/lib/manage'
import { registry, names, ist } from '@/lib/registry'
import { Login, Logout, Desk } from '@/components/desk'
import { Permissions } from '@/components/permissions'
import { Logo } from '@/components/ui'
import './admin.css'
export const metadata = { title: 'AlGloryThM / Staff', robots: { index: false, follow: false } }
export default async function Admin({
  params,
  searchParams,
}: {
  params: Promise<{ module?: string[] }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [u, { settings }] = await Promise.all([current(), content()])
  if (!u)
    return (
      <main className="login gridpaper">
        <Login brand={settings.Brand} logo={settings.Logo} />
      </main>
    )
  const { module: parts = [] } = await params,
    [m] = parts
  if (parts.length > 1 || (m && (!names.includes(m) || !can(u, m)))) notFound()
  const search = await searchParams,
    q = typeof search.q === 'string' ? search.q.slice(0, 120) : '',
    page = Math.min(100000, Math.max(1, Math.floor(Number(search.page) || 1)))
  return (
    <div className="staff">
      <aside>
        <Logo brand={settings.Brand} logo={settings.Logo} />
        <p>
          {u.name}
          <br />
          {u.role.name}
        </p>
        <nav aria-label="Administration">
          <Link href="/admin" aria-current={!m ? 'page' : undefined}>
            Overview
          </Link>
          {names
            .filter((key) => can(u, key))
            .map((key) => (
              <Link
                prefetch={false}
                aria-current={key === m ? 'page' : undefined}
                key={key}
                href={'/admin/' + key}
              >
                {registry[key][0]}
              </Link>
            ))}
        </nav>
        <Logout />
      </aside>
      <main>
        <small>Staff / {u.role.name}</small>
        <h1>{m ? registry[m][0] : 'Overview'}</h1>
        {m === 'user' && u.role.name === 'Super Admin' && (
          <Permissions
            groups={await db.role.findMany({
              where: { name: { not: 'Super Admin' } },
              select: { id: true, name: true, permissions: { select: { name: true } } },
              orderBy: { name: 'asc' },
            })}
          />
        )}
        {m ? (
          <Desk
            key={m + q + page}
            module={m}
            q={q}
            page={page}
            chapter={u.role.name === 'Chapter Admin'}
            reviewer={u.role.name === 'Reviewer'}
            {...await list(u, m, q, page)}
          />
        ) : (
          <>
            <div className="numbers">
              {Object.entries(await metrics(u))
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, v]) => (
                  <article key={k}>
                    <strong>{v}</strong>
                    {k}
                  </article>
                ))}
            </div>
            <h2>Recent activity</h2>
            {(
              await db.auditLog.findMany({
                where: can(u, 'auditLog') ? {} : { userId: u.id },
                include: { user: { select: { name: true } } },
                take: 12,
                orderBy: { createdAt: 'desc' },
              })
            ).map((l) => (
              <div className="record" key={l.id}>
                <span>
                  {l.user?.name} · {l.action} / {l.resource}
                </span>
                <small>{ist(l.createdAt)} IST</small>
              </div>
            ))}
          </>
        )}
      </main>
    </div>
  )
}
