import { z } from 'zod'
import { check } from './db'
import { choices, Field, paths } from './registry'
const https = z
  .url({ protocol: /^https$/ })
  .max(1500)
  .refine((s) => {
    try {
      return !new URL(s).username
    } catch {
      return false
    }
  })
const types: Record<string, z.ZodType> = {
  email: z.string().email().max(254).toLowerCase(),
  url: https,
  links: z
    .string()
    .max(6000)
    .refine((s) => s.split(/\r?\n/).every((v) => https.safeParse(v).success)),
  image: z.union([https, z.string().regex(/^\/api\/media\/[a-f0-9-]{36}\.webp$/)]),
  slug: z
    .string()
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  path: z.enum(paths),
  bool: z.boolean(),
  int: z.coerce.number().int().min(0).max(2147483647),
  positive: z.coerce.number().int().positive().max(2147483647),
  password: z.string().min(16).max(256),
  code: z
    .string()
    .regex(/^[a-zA-Z0-9-]{6,80}$/)
    .toUpperCase(),
  time: z.iso
    .datetime({ local: true, precision: -1 })
    .refine((x) => !x.endsWith('Z'))
    .transform((x) => new Date(x + ':00+05:30')),
  text: z.string().min(1).max(300),
  area: z.string().min(1).max(15000),
}
export function validate(list: Field[], raw: Record<string, unknown>) {
  const result: Record<string, any> = {}
  for (const f of list) {
    const val =
      typeof raw[f.name] === 'string' && f.type !== 'password' ? String(raw[f.name]).trim() : raw[f.name]
    if (f.optional && (val == null || val === '')) {
      result[f.name] = null
      continue
    }
    const schema = choices[f.type]
      ? z.enum(choices[f.type])
      : (types[f.name === 'slug' ? 'slug' : f.type] ?? types.text)
    if (f.name === 'phone')
      check(
        typeof val === 'string' && /^\+?[0-9 ()-]{7,24}$/.test(val) && val.replace(/\D/g, '').length >= 7,
        'Enter a valid phone number.',
      )
    const parsed = schema.safeParse(val)
    check(val !== '' && val !== null && parsed.success, 'Check ' + f.title + '.')
    result[f.name] = parsed.data
  }
  return result
}
export function validateSetting(name: string, value: string, enabled: boolean) {
  if (!enabled) return
  if (name === 'Logo' || name === 'Social')
    check(types[name === 'Logo' ? 'image' : 'links'].safeParse(value).success, 'Enter valid HTTPS links.')
  if (name === 'JoinFields')
    check(
      value
        .split(/[,\s]+/)
        .every((v) =>
          [
            'phone',
            'city',
            'organization',
            'profession',
            'linkedin',
            'github',
            'interests',
            'reason',
          ].includes(v),
        ),
      'Unknown membership field.',
    )
}
export function csvCell(value: unknown) {
  const s = value instanceof Date ? value.toISOString() : String(value ?? '')
  return '"' + (/^[\s]*[=+@-]|^[\t\r\n]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
