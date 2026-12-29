import { db, check } from './db'
import { formFields, inbox, available, pub } from './registry'
import { validate } from './validation'
import { table } from './manage'
export async function joinFields() {
  const s = await db.siteSetting.findUnique({ where: { name: 'JoinFields' } })
  return s?.enabled ? s.value : ''
}
export async function submit(m: string, raw: Record<string, unknown>) {
  check(inbox.includes(m), 'Unknown form.', 404)
  const data = validate(formFields(m, m === 'communityApplication' ? await joinFields() : ''), raw)
  await db.$transaction(async (tx) => {
    if (m === 'eventRegistration') {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id=${data.eventId} FOR UPDATE`
      const event = await tx.event.findUnique({ where: { id: data.eventId } })
      const count = await tx.eventRegistration.count({
        where: { eventId: data.eventId, status: { not: 'Rejected' } },
      })
      check(event?.registration === 'Internal' && available(event, count), 'Registration is closed.', 409)
    }
    if (m === 'recruitmentApplication')
      check(
        await tx.recruitmentOpening.findFirst({
          where: { id: data.openingId, status: 'Published', open: true, deadline: { gt: new Date() } },
        }),
        'Applications are closed.',
        409,
      )
    if (m === 'communityApplication' && data.chapterId)
      check(
        await tx.chapter.findFirst({ where: { id: data.chapterId, status: 'Active' } }),
        'Choose an active chapter.',
      )
    await table(tx, m).create({ data })
  })
}
export async function verify(code: string) {
  const certificate = await db.certificate.findFirst({
    where: { code: code.trim().toUpperCase(), event: { status: { in: pub } } },
    select: { name: true, event: { select: { name: true } }, category: true, issued: true, revoked: true },
  })
  check(certificate, 'No public certificate matches this ID.', 404)
  return certificate
}
