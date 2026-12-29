import { randomUUID } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { parse } from 'csv-parse/sync'
import { db, check } from './db'
import { Actor, scope, can } from './auth'
import { names, fields, inbox, fixed, Options, pub, localInput, roles } from './registry'
import { validate, validateSetting, csvCell } from './validation'
import { hash } from './password'

type Tx = Prisma.TransactionClient
type Row = Record<string, any>
// All delegate and column names originate in the registry. Never use unchecked request keys.
export function table(tx: Tx, m: string) {
  check(names.includes(m), 'Module not found', 404)
  return tx[m as keyof Tx] as unknown as {
    findMany: (q: Row) => Promise<Row[]>
    findFirst: (q: Row) => Promise<Row | null>
    count: (q: Row) => Promise<number>
    create: (q: Row) => Promise<Row>
    update: (q: Row) => Promise<Row>
    delete: (q: Row) => Promise<Row>
  }
}
const select = (m: string) =>
  Object.fromEntries(
    [
      'id',
      'updatedAt',
      'createdAt',
      ...fields(m)
        .map((f) => f.name)
        .filter((n) => n !== 'password'),
    ].map((k) => [k, true]),
  )
export function query(u: Actor, m: string, q: string) {
  const where = scope(u, m)
  const cols = fields(m).filter((f) =>
    [
      'name',
      'email',
      'city',
      'category',
      'subject',
      'organization',
      'action',
      'code',
      'status',
      'resource',
      'designation',
    ].includes(f.name),
  )
  return !q
    ? where
    : { ...where, OR: cols.map((f) => ({ [f.name]: { contains: q.slice(0, 120), mode: 'insensitive' } })) }
}
function related(u: Actor, m: string) {
  if (u.role.name !== 'Chapter Admin' || m === 'eventCategory') return {}
  check(u.chapterId, 'Chapter required', 403)
  // A module may still need scoped foreign key labels when direct editing is disabled.
  return m === 'chapter' ? { id: u.chapterId } : { chapterId: u.chapterId }
}
export async function options(u: Actor, m: string) {
  const opts: Options = {}
  for (const f of fields(m).filter((f) => f.type.startsWith('@'))) {
    const ref = f.type.slice(1)
    opts[f.name] =
      ref === 'role'
        ? await db.role.findMany({ select: { name: true, id: true } })
        : ((await table(db, ref).findMany({
            where: related(u, ref),
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
          })) as Options[string])
  }
  return opts
}
export async function list(u: Actor, m: string, q: string, page: number) {
  const where = query(u, m, q)
  const t = table(db, m)
  const [rows, total, opts] = await Promise.all([
    t.findMany({ where, select: select(m), orderBy: { updatedAt: 'desc' }, take: 20, skip: (page - 1) * 20 }),
    t.count({ where }),
    options(u, m),
  ])
  return {
    rows: rows.map((r) =>
      Object.fromEntries(
        Object.entries(r).map(([k, v]) => [
          k,
          v instanceof Date ? (k === 'updatedAt' ? v.toISOString() : localInput(v)) : v,
        ]),
      ),
    ),
    total,
    opts,
  }
}
export function audit(tx: Tx, u: Actor, resource: string, action: string, record?: string) {
  return tx.auditLog.create({ data: { userId: u.id, resource, action, record } })
}
async function relations(tx: Tx, u: Actor, m: string, data: Row) {
  for (const f of fields(m).filter((f) => f.type.startsWith('@') && data[f.name])) {
    const ref = f.type.slice(1)
    if (ref === 'role') continue
    check(
      await table(tx, ref).findFirst({
        where: { AND: [{ id: data[f.name] }, related(u, ref)] },
        select: { id: true },
      }),
      'Invalid or inaccessible association.',
      403,
    )
  }
  if (u.role.name === 'Chapter Admin' && !inbox.includes(m)) {
    if (m === 'fAQ') check(data.eventId, 'Choose an event.')
    if (fields(m).some((f) => f.name === 'chapterId'))
      check(data.chapterId === u.chapterId, 'Use your assigned chapter.', 403)
  }
  if (m === 'event' && pub.includes(data.status)) {
    check(
      data.start &&
        data.end &&
        data.start < data.end &&
        data.description &&
        data.categoryId &&
        data.chapterId,
      'Confirm chapter, category, description and both dates before publishing.',
    )
    check(!data.deadline || data.deadline <= data.end, 'Deadline must precede the event end.')
    check(data.registration !== 'External' || data.registerUrl, 'Provide the registration link.')
  }
  if (m === 'user') {
    const role = await tx.role.findUniqueOrThrow({ where: { id: data.roleId } })
    check(role.name !== 'Chapter Admin' || data.chapterId, 'Assign a chapter.')
  }
  if (m === 'mediaAsset') check(data.image || data.website || data.description, 'Add media, a link or text.')
}
export async function save(u: Actor, m: string, body: Row) {
  const where = scope(u, m)
  const id = body.id,
    remove = body.action === 'delete'
  check(m !== 'auditLog' && (!id || typeof id === 'string') && (!remove || id), 'Invalid action.')
  const limited = inbox.includes(m)
  check(!(remove && fixed.includes(m)) && (!(fixed.includes(m) || limited) || id), 'Use an existing record.')
  check(!(remove && u.role.name === 'Reviewer'), 'Access denied', 403)
  if (u.role.name === 'Chapter Admin' && m === 'chapter') check(id && !remove, 'Access denied', 403)
  if (m === 'user') check(!remove, 'Deactivate staff to preserve the audit trail.')
  if (m === 'user') check(id !== u.id, 'Have another super admin manage your own account.')
  const editable = fields(m).filter((f) =>
    limited ? ['status', 'notes'].includes(f.name) : !(fixed.includes(m) && f.name === 'name'),
  )
  const data = remove ? {} : validate(editable, body.data ?? {})
  if (!remove && m === 'user') {
    check(id || data.password, 'Set a password.')
    if (data.password) data.passwordHash = await hash(data.password)
    delete data.password
  }
  return db.$transaction(
    async (tx) => {
      const t = table(tx, m)
      const existing = id ? await t.findFirst({ where: { AND: [where, { id }] } }) : null
      if (id) {
        check(existing, 'Record unavailable.', 404)
        check(
          existing.updatedAt.toISOString() === body.version,
          'This record changed. Refresh before continuing.',
          409,
        )
      }
      if (!remove) {
        if (m === 'siteSetting' && existing?.name === 'Brand')
          check(data.enabled, 'The brand must remain enabled.')
        if (m === 'siteSetting') validateSetting(existing!.name, data.value, data.enabled)
        if (m === 'event' && data.capacity && id) {
          const taken = await tx.eventRegistration.count({
            where: { eventId: id, status: { not: 'Rejected' } },
          })
          check(taken <= data.capacity, 'Capacity is below the current registration count.')
        }
        if (m === 'eventRegistration' && existing?.status === 'Rejected' && data.status !== 'Rejected') {
          const event = await tx.event.findUniqueOrThrow({ where: { id: existing.eventId } })
          if (event.capacity)
            check(
              (await tx.eventRegistration.count({
                where: { eventId: event.id, status: { not: 'Rejected' } },
              })) < event.capacity,
              'No seats remain.',
            )
        }
        if (m === 'certificate') data.code = data.code || existing?.code || 'AG-' + randomUUID().toUpperCase()
        await relations(tx, u, m, data)
      }
      if (remove && m === 'event')
        check(!(await tx.certificate.count({ where: { eventId: id } })), 'Archive this event instead.')
      const result = remove
        ? await t.delete({ where: { id } })
        : id
          ? await t.update({ where: { id }, data })
          : await t.create({ data })
      if (m === 'user' && id) await tx.session.deleteMany({ where: { userId: id } })
      await audit(tx, u, m, remove ? 'Delete' : id ? 'Edit' : 'Create', result.id)
    },
    { isolationLevel: 'Serializable' },
  )
}
export async function importCertificates(u: Actor, csv: string) {
  scope(u, 'certificate')
  let rows: Row[]
  try {
    rows = parse(csv, { columns: true, trim: true, bom: true, skip_empty_lines: true })
  } catch {
    throw new Error('Invalid CSV', { cause: 'csv' })
  }
  check(rows.length > 0 && rows.length <= 500, 'Import 1–500 records at a time.')
  const data = rows.map((row) => {
    check(['', 'true', 'false', undefined].includes(row.revoked), 'Use true or false for revoked.')
    return validate(fields('certificate'), { ...row, revoked: row.revoked === 'true' })
  })
  await db.$transaction(async (tx) => {
    for (const eventId of new Set(data.map((r) => r.eventId)))
      await relations(tx, u, 'certificate', { eventId })
    await tx.certificate.createMany({
      data: data.map((r) => ({
        code: r.code || 'AG-' + randomUUID().toUpperCase(),
        eventId: r.eventId,
        name: r.name,
        issued: r.issued,
        category: r.category,
        revoked: r.revoked,
      })),
    })
    await audit(tx, u, 'certificate', 'Import ' + rows.length)
  })
}
export async function exportRows(u: Actor, m: string, q: string) {
  const t = table(db, m),
    where = query(u, m, q)
  const rows = await t.findMany({ select: select(m), where, take: 10001, orderBy: { id: 'asc' } })
  check(rows.length <= 10000, 'Narrow the search to 10,000 records or fewer.')
  const keys = [
    'id',
    ...fields(m)
      .map((f) => f.name)
      .filter((k) => k !== 'password'),
    'createdAt',
  ]
  await audit(db, u, m, 'Export ' + rows.length)
  return [keys, ...rows.map((r) => keys.map((k) => (k === 'issued' ? localInput(r[k]) : r[k])))]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n')
}
export async function permissions(u: Actor, id: string, grants: string[]) {
  check(u.role.name === 'Super Admin' && can(u, 'user'), 'Access denied', 403)
  await db.$transaction(async (tx) => {
    const role = await tx.role.findUniqueOrThrow({ where: { id } })
    check(
      role.name !== 'Super Admin' && grants.every((m) => roles[role.name]?.includes(m)),
      'Invalid role or permission.',
      403,
    )
    await tx.role.update({ where: { id }, data: { permissions: { set: grants.map((name) => ({ name })) } } })
    await audit(tx, u, 'role', 'Permissions for ' + role.name + ' · ' + grants.join(', '), id)
  })
}
export async function metrics(u: Actor) {
  const now = new Date()
  const totals: Record<string, number> = {}
  const count = async (m: string, label: string, filters: Row = {}) => {
    if (can(u, m)) totals[label] = await table(db, m).count({ where: { ...scope(u, m), ...filters } })
  }
  await Promise.all([
    count('event', 'All events'),
    count('event', 'Upcoming', { status: 'Published', start: { gt: now } }),
    count('event', 'Past', { status: { in: pub }, end: { lte: now } }),
    count('chapter', 'Active chapters', { status: 'Active' }),
    count('teamMember', 'Team', { active: true }),
    count('certificate', 'Certificates'),
    ...inbox.map((m) =>
      count(
        m,
        (
          {
            communityApplication: 'Membership requests',
            recruitmentApplication: 'Applicants',
            eventRegistration: 'Registrations',
            sponsorshipInquiry: 'Partnerships',
            contactInquiry: 'Contact',
          } as Row
        )[m],
      ),
    ),
  ])
  return totals
}
