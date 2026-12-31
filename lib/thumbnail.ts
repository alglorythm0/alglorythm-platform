// Share one strict allowlist between the image optimizer and server-side event mapping.
const base = process.env.SUPABASE_URL
const mediaPath = '/storage/v1/object/public/media/'
export const thumbnailPattern = base?.startsWith('https://')
  ? new URL(mediaPath + '*', new URL(base).origin)
  : null

export function canResizePoster(src: string | null) {
  if (!src || !thumbnailPattern || !URL.canParse(src)) return false
  const url = new URL(src)
  return (
    url.origin === thumbnailPattern.origin &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash &&
    url.pathname.startsWith(mediaPath) &&
    /^[\w-]+\.webp$/i.test(url.pathname.slice(mediaPath.length))
  )
}
