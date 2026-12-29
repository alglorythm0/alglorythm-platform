import { fromMarkdown } from 'mdast-util-from-markdown'
import { toString } from 'mdast-util-to-string'

export function meaningful(value?: string | null) {
  const text = value?.trim()
  return text && !/^(?:[-–—]+|n\/?a|null)$/i.test(text) ? text : undefined
}

export function summary(value?: string | null, limit = 155) {
  if (!meaningful(value)) return ''
  const blocks = fromMarkdown(value!)
    .children.map((node) => ({
      prose: node.type === 'paragraph' && !(node.children.length === 1 && node.children[0].type === 'strong'),
      text: toString(node, { includeHtml: false, includeImageAlt: false }).replace(/\s+/g, ' ').trim(),
    }))
    .filter((b) => b.text)
  const text = (blocks.find((b) => b.prose) ?? blocks[0])?.text || ''
  if (text.length <= limit) return text
  const excerpt = text.slice(0, limit - 1)
  const complete = excerpt.match(/^.{55,}[.!?](?=\s|$)/u)
  if (complete) return complete[0]
  const short = excerpt
    .replace(/\s+\S*$/, '')
    .replace(/\s+(and|or|the|for|to|with|at|an?|of|by|in|is|on|from)$/i, '')
  return short.replace(/[,.:–—\- ]+$/, '') + '…'
}

export function eventLocation(event: { city?: string | null; venue?: string | null }) {
  const known = (s?: string | null) =>
    s && !/^(tba|tbc|tbd|(?:venue )?to be (?:announced|confirmed|decided))\.?$/i.test(s) ? s : undefined
  const venue = known(meaningful(event.venue))
  const city = known(meaningful(event.city))
  return {
    venue,
    city,
    label: venue
      ? [...new Set([venue, city].filter(Boolean))].join(', ')
      : [city, 'Venue TBA'].filter(Boolean).join(' · '),
  }
}
export const proposed = (text?: string | null) => /\bproposed date\b/i.test(text || '')
