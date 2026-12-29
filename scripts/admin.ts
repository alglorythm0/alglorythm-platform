import 'dotenv/config'
import { z } from 'zod'
import { db } from '../lib/db'
import { hash } from '../lib/password'
async function run() {
  const email = z.string().email().parse(process.argv[2]).toLowerCase()
  if (!process.stdin.isTTY) throw Error('Use an interactive terminal')
  const password = await new Promise<string>((resolve) => {
    let s = ''
    process.stdout.write('New password (16–256 characters, hidden): ')
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (data: string) => {
      for (const c of data) {
        if (c === '\x03') process.exit(1)
        if (c === '\r' || c === '\n') {
          process.stdin.setRawMode(false)
          process.stdin.pause()
          resolve(s)
          return
        }
        if (c === '\b' || c === '\x7f') s = s.slice(0, -1)
        else if (c >= ' ') s += c
      }
    })
  })
  if (password.length < 16 || password.length > 256) throw Error('Password length must be 16–256')
  const passwordHash = await hash(password)
  await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { email, name: email.split('@')[0], passwordHash, role: { connect: { name: 'Super Admin' } } },
    })
    await tx.auditLog.create({ data: { userId: u.id, action: 'Bootstrap', resource: 'user', record: u.id } })
  })
  console.log('\nAdministrator created.')
}
run()
  .catch(() => {
    console.error('Check email, password length, database, roles and existing accounts.')
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
