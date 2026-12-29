import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { guard, login, logout, current } from '@/lib/auth'
import { check, Problem, validateDeployment } from '@/lib/db'
import { submit, verify } from '@/lib/submissions'
import { save, importCertificates, exportRows, permissions } from '@/lib/manage'
import { upload } from '@/lib/storage'
import { answer } from '@/lib/content'
export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  try {
    validateDeployment()
    const { action } = await params
    await guard(
      req,
      action === 'login' ? 'login' : action === 'submit' ? 'forms' : 'api',
      action === 'login' ? 15 : action === 'submit' ? 30 : 180,
    )
    check(Number(req.headers.get('content-length')) < 4200000, 'File too large.', 413)
    if (action === 'upload') {
      const u = await current()
      check(u, 'Sign in first.', 401)
      return Response.json({ url: await upload(u, (await req.formData()).get('file') as File) })
    }
    const raw = await req.text()
    check(raw.length <= (action === 'import' ? 500000 : 100000), 'Message too long.', 413)
    const b = z.record(z.string(), z.unknown()).parse(JSON.parse(raw))
    const mod = String(b.module)
    switch (action) {
      case 'login':
        await login(req, b)
        break
      case 'logout':
        await logout()
        break
      case 'submit':
        await submit(mod, z.record(z.string(), z.unknown()).parse(b.data))
        break
      case 'verify':
        return Response.json(await verify(z.string().max(80).parse(b.code)))
      case 'ask': {
        const result = await answer(z.string().min(1).max(250).parse(b.question))
        check(result, 'Assistant is disabled.', 404)
        return Response.json(result)
      }
      default: {
        const u = await current()
        check(u, 'Session expired. Sign in again.', 401)
        if (action === 'permissions')
          await permissions(u, z.string().parse(b.id), z.array(z.string()).max(40).parse(b.permissions))
        else if (action === 'save') await save(u, mod, b)
        else if (action === 'import') await importCertificates(u, z.string().parse(b.csv))
        else if (action === 'export')
          return new Response(await exportRows(u, mod, String(b.q || '')), {
            headers: {
              'Content-Type': 'text/csv;charset=utf-8',
              'Content-Disposition': 'attachment; filename="' + mod + '.csv"',
            },
          })
        else throw new Problem('Not found.', 404)
      }
    }
    return Response.json({ ok: true })
  } catch (e) {
    if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status })
    if (e instanceof SyntaxError || e instanceof z.ZodError || (e instanceof Error && e.cause === 'csv'))
      return Response.json({ error: 'Check the supplied information.' }, { status: 400 })
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ['P2002', 'P2003', 'P2025', 'P2034'].includes(e.code)
    )
      return Response.json(
        { error: 'Duplicate, changed or linked record. Check your details and retry.' },
        { status: 409 },
      )
    console.error(
      'Request failed',
      e instanceof Prisma.PrismaClientKnownRequestError ? e.code : 'unexpected error',
    )
    return Response.json({ error: 'We could not process this request. Please try again.' }, { status: 500 })
  }
}
