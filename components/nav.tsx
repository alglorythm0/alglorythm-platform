'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { ArrowUpRight, ChevronDown, Menu, X, Send, MessageCircle, Copy, Check } from 'lucide-react'
import { Logo, Action } from './ui'
import { request } from './request'
type Item = { name: string; path: string; primary: boolean }
export function Nav({ items, settings }: { items: Item[]; settings: Record<string, string> }) {
  const path = usePathname()
  const [open, set] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    set(false)
  }, [path])
  useEffect(() => {
    function dismiss(e: Event) {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [])
  const top = items.filter((x) => x.primary).slice(0, 5)
  const link = (i: Item) => (
    <Link
      key={i.path}
      href={i.path}
      aria-current={path === i.path ? 'page' : undefined}
      onClick={() => set(false)}
    >
      {i.name}
      <ArrowUpRight size={18} />
    </Link>
  )
  return (
    <header
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          ref.current
            ?.querySelector<HTMLButtonElement>(
              matchMedia('(max-width:940px)').matches ? '.mobileTrigger' : 'nav button',
            )
            ?.focus()
          set(false)
        }
      }}
    >
      <Logo brand={settings.Brand} logo={settings.Logo} />
      <nav aria-label="Primary">
        {top.map(link)}
        <button aria-controls="more" aria-expanded={open} onClick={() => set(!open)}>
          More <ChevronDown size={16} />
        </button>
      </nav>
      <div className="right">
        <Action href="/join" style="purple">
          Join Community
        </Action>
        <button
          className="mobileTrigger"
          onClick={() => set(!open)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="more"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div id="more">
          {items.map((i) => (
            <div key={i.path} className={top.includes(i) ? 'onlyMobile' : ''}>
              {link(i)}
            </div>
          ))}
          <div>
            <Link href="/partners#inquire" onClick={() => set(false)}>
              Partner With Us <ArrowUpRight />
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
export function Assistant({ name }: { name: string }) {
  const [show, set] = useState(false),
    [busy, wait] = useState(false),
    [result, update] = useState<{ text: string; path?: string }>()
  const launcher = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (show) {
      dialog.current?.showModal()
      return
    }
    const button = launcher.current
    if (!button) return
    const measure = () => {
      const rect = button.getBoundingClientRect()
      const collision = [
        ...document.querySelectorAll(
          'main a,main button, main form, summary, .closing a, footer a,header a,header button, #more, .artFrame, .selection, .categoryBar',
        ),
      ].some((el) => {
        const b = el.getBoundingClientRect()
        return (
          b.width &&
          b.left < rect.right + 7 &&
          b.right > rect.left - 7 &&
          b.bottom > rect.top - 7 &&
          b.top < rect.bottom + 7
        )
      })
      button.classList.toggle('away', collision)
    }
    let frame = 0
    const queue = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(queue)
    resize.observe(document.body)
    const changes = new MutationObserver(queue)
    changes.observe(document.body, { childList: true, subtree: true })

    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      changes.disconnect()
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
    }
  }, [show])
  async function ask(question: string) {
    if (!question.trim()) return
    wait(true)
    try {
      update(await request('ask', { question }))
    } catch (e) {
      update({ text: (e as Error).message })
    } finally {
      wait(false)
    }
  }
  return (
    <aside className="assistant">
      <dialog aria-label={name} ref={dialog} onClose={() => set(false)} className="chat">
        {show && (
          <>
            <h2>
              {name}{' '}
              <button aria-label="Close assistant" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </h2>
            <small>Community FAQ</small>
            <div className="prompts">
              {['Events', 'Join', 'Chapters', 'Partners', 'Initiatives', 'Register'].map((p) => (
                <button key={p} disabled={busy} onClick={() => ask(p)}>
                  {p}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              {busy
                ? 'Looking up…'
                : result && (
                    <>
                      <p className="lines">{result.text}</p>
                      {result.path && (
                        <Link className="inline" onClick={() => dialog.current?.close()} href={result.path}>
                          Visit page ↗
                        </Link>
                      )}
                    </>
                  )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                ask(String(new FormData(e.currentTarget).get('q')))
                e.currentTarget.reset()
              }}
            >
              <input
                autoFocus
                name="q"
                aria-label="Ask a question"
                maxLength={250}
                placeholder="Ask a question…"
                required
              />
              <button disabled={busy} aria-label="Ask">
                <Send size={20} />
              </button>
            </form>
          </>
        )}
      </dialog>
      <button ref={launcher} className="chatOpen" aria-label={'Ask ' + name} onClick={() => set(true)}>
        <MessageCircle />
      </button>
    </aside>
  )
}
export function Share() {
  const [done, set] = useState(false)
  return (
    <button
      className="btn paper"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.href)
          set(true)
        } catch {
          window.prompt('Copy this URL', location.href)
        }
      }}
    >
      {done ? (
        <>
          <Check />
          Copied
        </>
      ) : (
        <>
          <Copy />
          Copy link
        </>
      )}
    </button>
  )
}
