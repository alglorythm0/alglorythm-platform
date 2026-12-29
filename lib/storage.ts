import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { check, Problem } from './db'
import { audit } from './manage'
import { Actor, can } from './auth'
import { db } from './db'
export function storageHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'image/webp' }
  // Only legacy service-role keys are JWTs.
  if (!key.startsWith('sb_secret_')) headers.authorization = 'Bearer ' + key
  return headers
}
export async function upload(u: Actor, file: File) {
  check(
    ['mediaAsset', 'event', 'teamMember', 'partner', 'pageContent'].some((m) => can(u, m)),
    'Access denied',
    403,
  )
  check(
    file instanceof File &&
      file.size <= 4000000 &&
      ['image/png', 'image/jpeg', 'image/webp'].includes(file.type),
    'Choose a JPEG, PNG or WebP under 4 MB.',
  )
  const input = Buffer.from(await file.arrayBuffer())
  let output: Buffer
  try {
    const pipeline = sharp(input, { limitInputPixels: 24000000, failOn: 'error' })
    const metadata = await pipeline.metadata()
    check(file.type === 'image/' + metadata.format, 'Invalid file.')
    output = await pipeline
      .rotate()
      .resize({ width: 2160, height: 2160, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer()
  } catch {
    throw new Problem('Unsupported or damaged image.')
  }
  const fileName = randomUUID() + '.webp'
  let url = ''
  if (process.env.STORAGE_DRIVER === 'supabase') {
    const { SUPABASE_URL } = process.env
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
    check(SUPABASE_URL?.startsWith('https://') && key, 'Storage not configured.', 503)
    const base = new URL(SUPABASE_URL!).origin + '/storage/v1/object'
    const response = await fetch(base + '/media/' + fileName, {
      method: 'POST',
      headers: storageHeaders(key),
      body: new Uint8Array(output),
    })
    check(response.ok, 'Storage unavailable.', 503)
    url = base + '/public/media/' + fileName
  } else {
    check(!process.env.VERCEL && process.env.STORAGE_DRIVER === 'local', 'Persistent storage required.', 503)
    await mkdir('uploads', { recursive: true })
    await writeFile('uploads/' + fileName, output, { flag: 'wx' })
    url = '/api/media/' + fileName
  }
  await audit(db, u, 'mediaAsset', 'Upload', fileName)
  return url
}
