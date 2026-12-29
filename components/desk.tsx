'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { Plus, Download, ArrowUpRight, X } from 'lucide-react'
import { fields, fixed, inbox, Options } from '@/lib/registry'
import { Input, values } from './forms'
import { request } from './request'
import { Logo } from './ui'
export function Login({ brand, logo }: { brand: string; logo?: string }) {
  const [busy, wait] = useState(false),
    [error, warn] = useState('')
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        wait(true)
        warn('')
        try {
          await request('login', Object.fromEntries(new FormData(e.currentTarget)))
          location.assign('/admin')
        } catch (e) {
          warn((e as Error).message)
          wait(false)
        }
      }}
    >
      <Logo brand={brand} logo={logo} stacked />
      <h1>Staff sign in</h1>
      <label>
        Email
        <input type="email" autoComplete="username" name="email" required />
      </label>
      <label>
        Password
        <input type="password" autoComplete="current-password" name="password" required />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn purple" disabled={busy}>
        Sign in <ArrowUpRight />
      </button>
    </form>
  )
}
export function Logout() {
  return (
    <button
      className="inline"
      onClick={async () => {
        await request('logout', {})
        location.replace('/admin')
      }}
    >
      Sign out
    </button>
  )
}
type Row = Record<string, any>
export function Desk({
  module: m,
  rows,
  opts,
  q,
  page,
  total,
  chapter,
  reviewer,
}: {
  module: string
  rows: Row[]
  opts: Options
  q: string
  page: number
  total: number
  chapter: boolean
  reviewer: boolean
}) {
  const [row, edit] = useState<Row>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [notice, set] = useState('')
  const router = useRouter(),
    editor = useRef<HTMLDialogElement>(null)
  const limited = inbox.includes(m),
    locked = fixed.includes(m) || (chapter && m === 'chapter'),
    read = m === 'auditLog'
  const visible = fields(m)
  const editable = visible.filter((f) =>
    limited ? ['notes', 'status'].includes(f.name) : !fixed.includes(m) || f.name !== 'name',
  )
  const href = (n: number) => '?page=' + n + '&q=' + encodeURIComponent(q)
  function open(item: Row) {
    edit(item)
    warn('')
    set('')
    editor.current?.showModal()
  }
  function show(item: Row, k: string) {
    const v = item[k]
    return opts[k]?.find((o) => o.id === v)?.name ?? (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v || '—')
  }
  async function act(action: string, body: Row) {
    warn('')
    set('')
    wait(true)
    try {
      await request(action, { module: m, ...body })
      editor.current?.close()
      edit(undefined)
      set(action === 'export' ? 'CSV downloaded.' : 'Changes saved.')
      router.refresh()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="tools">
        <form>
          <input name="q" placeholder="Search records" aria-label="Search records" defaultValue={q} />
          <button className="btn ink">Search</button>
        </form>
        {q && (
          <Link href={'/admin/' + m} className="inline">
            Clear
          </Link>
        )}
        {!locked && !limited && !read && (
          <button className="btn purple" onClick={() => open({})}>
            <Plus />
            Create
          </button>
        )}
        <button className="btn paper" disabled={busy} onClick={() => act('export', { q })}>
          <Download />
          CSV
        </button>
      </div>
      {m === 'certificate' && (
        <details>
          <summary>Import certificates</summary>
          <p>
            Use the CSV header <code>name,eventId,category,issued,code,revoked</code>
          </p>
          <p>
            Use the ID shown under Events. Enter IST as YYYY-MM-DDTHH:mm. Leave code blank to generate an ID.
            Use true or false for revoked. Up to 500 rows.
          </p>
          <label>
            CSV file
            <input
              type="file"
              accept=".csv"
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) {
                  e.target.value = ''
                  if (f.size > 500000) return warn('Maximum 500 KB.')
                  await act('import', { csv: await f.text() })
                }
              }}
            />
          </label>
        </details>
      )}
      {m === 'siteSetting' && (
        <p className="note">
          Assistant controls the FAQ widget. Social accepts one HTTPS URL per line. JoinFields accepts
          comma-separated field names. Disable it to keep only the required details and chapter.
        </p>
      )}
      {m === 'pageContent' && (
        <p className="note">
          Publish to show a homepage section. Use line breaks for the hero, ticker, values and benefits. The
          home image replaces the mascot.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && !row && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p>
        {total} record{total !== 1 ? 's' : ''}
      </p>
      {rows.map((item) => (
        <button className="record" key={item.id} onClick={() => open(item)}>
          <span>
            <b>{item.name || item.action}</b>
            <small>
              {[
                item.code,
                item.email,
                item.resource,
                item.designation,
                item.heading,
                item.path,
                item.dateNote,
                item.eventId && show(item, 'eventId'),
                item.openingId && show(item, 'openingId'),
                m === 'event' && item.id,
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </span>
          <span>
            {item.status ??
              ('enabled' in item
                ? item.enabled
                  ? 'Enabled'
                  : 'Disabled'
                : 'active' in item
                  ? item.active
                    ? 'Active'
                    : 'Inactive'
                  : 'revoked' in item
                    ? item.revoked
                      ? 'Revoked'
                      : 'Valid'
                    : read
                      ? 'View'
                      : 'Edit')}{' '}
            ↗
          </span>
        </button>
      ))}
      <div className="tools">
        {page > 1 && (
          <Link className="inline" href={href(page - 1)}>
            ← Previous
          </Link>
        )}
        {total > page * 20 && (
          <Link className="inline" href={href(page + 1)}>
            Next →
          </Link>
        )}
      </div>
      <dialog
        ref={editor}
        className="editor"
        onClose={() => {
          edit(undefined)
          warn('')
        }}
        aria-label="Record editor"
      >
        {row && (
          <form
            key={row.id || 'new'}
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              act('save', {
                action: 'save',
                id: row.id,
                version: row.updatedAt,
                data: values(e.currentTarget, editable),
              })
            }}
          >
            <div className="full">
              <button type="button" aria-label="Close editor" onClick={() => editor.current?.close()}>
                <X />
              </button>
              <h2>{row.name || row.action || (row.id ? 'Edit' : 'New record')}</h2>
              {row.id && <small>ID · {row.id}</small>}
            </div>
            {(limited || read) && (
              <dl className="full">
                {visible
                  .filter((f) => read || !editable.includes(f))
                  .map((f) => (
                    <div key={f.name}>
                      <dt>{f.title}</dt>
                      <dd>{show(row, f.name)}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {!read &&
              editable.map((f) => (
                <Input
                  key={f.name}
                  field={f}
                  options={opts}
                  value={
                    row[f.name] ??
                    (f.name === 'active'
                      ? true
                      : f.name === 'chapterId' && chapter
                        ? opts.chapterId?.[0]?.id
                        : undefined)
                  }
                />
              ))}
            {error && (
              <p role="alert" className="full error">
                {error}
              </p>
            )}
            {!read && (
              <div className="actions full">
                <button disabled={busy} className="btn purple">
                  Save
                </button>
                {row.id && !locked && !reviewer && m !== 'user' && (
                  <button
                    type="button"
                    disabled={busy}
                    className="inline"
                    onClick={() => {
                      if (confirm('Delete this record permanently?'))
                        act('save', { action: 'delete', id: row.id, version: row.updatedAt })
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </form>
        )}
      </dialog>
    </>
  )
}
