import { readFile } from 'node:fs/promises'
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!process.env.VERCEL && process.env.STORAGE_DRIVER === 'local' && /^[a-f0-9-]{36}\.webp$/.test(file)) {
    const data = await readFile('uploads/' + file).catch(() => null)
    if (data)
      return new Response(new Uint8Array(data), {
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public,max-age=31536000,immutable' },
      })
  }
  return new Response(null, { status: 404 })
}
