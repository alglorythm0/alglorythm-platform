'use client'
import { useState, useRef } from 'react'
import { ArrowUpRight, X, Check, Upload } from 'lucide-react'
import { choices, Field, Options, ist } from '@/lib/registry'
import { request } from './request'
export function Input({ field, options = {}, value }: { field: Field; options?: Options; value?: any }) {
  const { name, type, title, optional } = field
  const ref = useRef<HTMLInputElement>(null)
  const [message, set] = useState('')
  if (type === 'bool')
    return (
      <label className="tick">
        <input type="checkbox" name={name} defaultChecked={!!value} />
        {title}
      </label>
    )
  const props = {
    name,
    required: !optional,
    defaultValue: value ?? (type === 'int' ? 0 : ''),
    maxLength:
      type === 'area' ? 15000 : type === 'links' ? 6000 : ['url', 'image'].includes(type) ? 1500 : 300,
  }
  const items = options[name] ?? choices[type]?.map((s) => ({ id: s, name: s }))
  return (
    <div className={'field ' + (['area', 'links', 'image'].includes(type) ? 'full' : '')}>
      <label>
        {title}
        {type === 'time' ? ' (IST)' : ''}
        {!optional && ' *'}
        {items ? (
          <select {...props}>
            {(optional || type.startsWith('@')) && <option value="">Select…</option>}
            {items.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        ) : ['area', 'links'].includes(type) ? (
          <textarea {...props} rows={4} />
        ) : (
          <input
            {...props}
            ref={ref}
            type={
              type === 'time'
                ? 'datetime-local'
                : type === 'positive' || type === 'int'
                  ? 'number'
                  : ['email', 'password', 'url'].includes(type)
                    ? type
                    : 'text'
            }
            min={type === 'positive' ? 1 : 0}
            autoComplete={type === 'password' ? 'new-password' : undefined}
          />
        )}
      </label>
      {type === 'image' && (
        <>
          <label className="upload">
            <Upload size={18} /> Upload public image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const form = new FormData()
                form.set('file', file)
                set('Uploading…')
                try {
                  const r = await request('upload', form)
                  ref.current!.value = r.url
                  set('Uploaded. Save to apply.')
                } catch (e) {
                  set((e as Error).message)
                }
              }}
            />
          </label>
          <span role="status">{message}</span>
        </>
      )}
    </div>
  )
}
export function values(form: HTMLFormElement, list: Field[]) {
  const data = new FormData(form)
  return Object.fromEntries(
    list.map((f) => [f.name, f.type === 'bool' ? data.has(f.name) : data.get(f.name)]),
  )
}
export function Form({
  module: listName,
  list = [],
  options,
  defaults = {},
  button,
}: {
  module: string
  list?: Field[]
  options?: Options
  defaults?: Record<string, string>
  button: string
}) {
  const [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [result, set] = useState<any>()
  const verification = listName === 'verify'
  const grouped = ['communityApplication', 'sponsorshipInquiry'].includes(listName)
  const optional = grouped ? list.filter((f) => f.optional) : []
  const field = (f: Field) =>
    f.name in defaults && f.name !== 'chapterId' ? (
      <input key={f.name} type="hidden" name={f.name} value={defaults[f.name]} />
    ) : (
      <Input key={f.name} field={f} value={defaults[f.name]} options={options} />
    )
  if (result && !verification)
    return (
      <div className="success" role="status">
        <Check />{' '}
        {listName === 'eventRegistration'
          ? 'Registration received.'
          : 'Thank you. Your submission has been received.'}
      </div>
    )
  return (
    <form
      className="form"
      method="post"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        wait(true)
        warn('')
        set(undefined)
        try {
          const response = verification
            ? await request('verify', { code: new FormData(form).get('code') })
            : await request('submit', { module: listName, data: values(form, list) })
          if (!verification && response?.ok !== true)
            throw Error('We could not confirm receipt. Please try again.')
          set(response)
        } catch (e) {
          const message = (e as Error).message
          const f = list.find(
            (f) =>
              message === 'Check ' + f.title + '.' ||
              (f.name === 'phone' && message.includes('phone number')),
          )
          if (f) {
            const input = form.elements.namedItem(f.name)
            if (input instanceof HTMLElement) {
              const panel = input.closest('details')
              if (panel) panel.open = true
              input.focus()
            }
          }
          warn(f?.type === 'url' ? 'Enter a full HTTPS address for ' + f.title + '.' : message)
        } finally {
          wait(false)
        }
      }}
    >
      {verification ? (
        <label className="full">
          Certificate ID
          <input required name="code" maxLength={80} />
        </label>
      ) : (
        list.filter((f) => !grouped || !f.optional).map(field)
      )}
      {optional.length > 0 && (
        <details className="full optional">
          <summary>
            {listName === 'sponsorshipInquiry' ? 'Event interest' : 'Chapter and profile details'} (optional)
          </summary>
          <div className="form">{optional.map(field)}</div>
        </details>
      )}
      {!verification && (
        <p className="full note">
          Fields marked * are required. Authorized staff will use your information to process this request.
        </p>
      )}
      <div className="full">
        <button className="btn purple" disabled={busy}>
          {busy ? 'Sending…' : button} <ArrowUpRight />
        </button>
      </div>
      {error && (
        <p role="alert" className="error full">
          {error}
        </p>
      )}
      {result && verification && (
        <div className="full receipt" role="status">
          <h3>{result.revoked ? 'Revoked' : 'Verified'}</h3>
          <p>
            {result.name} · {result.event.name}
          </p>
          <p>
            {result.category} · {ist(new Date(result.issued), false)}
          </p>
        </div>
      )}
    </form>
  )
}
export function Zoom({ src, name }: { src: string; name: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button className="zoom" onClick={() => ref.current?.showModal()}>
        <img loading="lazy" src={src} alt={name} />
      </button>
      <dialog
        ref={ref}
        aria-label={name}
        onClick={(e) => {
          if (e.target === ref.current) e.currentTarget.close()
        }}
      >
        <button aria-label="Close" onClick={() => ref.current?.close()}>
          <X />
        </button>
        <img loading="lazy" src={src} alt={name} />
      </dialog>
    </>
  )
}
