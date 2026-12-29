'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { registry, roles } from '@/lib/registry'
import { request } from './request'
type Access = { id: string; name: string; permissions: { name: string }[] }
export function Permissions({ groups }: { groups: Access[] }) {
  const [msg, set] = useState(''),
    [busy, wait] = useState(false)
  const router = useRouter()
  return (
    <details>
      <summary>Role permissions</summary>
      <p>
        Limit module access for each staff role. Changes apply to all users of that role on their next
        request. Super admins retain full access.
      </p>
      {groups.map((group) => (
        <details key={group.id}>
          <summary>{group.name}</summary>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault()
              set('')
              wait(true)
              try {
                const permissions = new FormData(e.currentTarget).getAll('grant')
                await request('permissions', { id: group.id, permissions })
                set(group.name + ' permissions updated.')
                router.refresh()
              } catch (e) {
                set((e as Error).message)
              } finally {
                wait(false)
              }
            }}
          >
            {roles[group.name]?.map((m) => (
              <label key={m} className="tick">
                <input
                  type="checkbox"
                  name="grant"
                  value={m}
                  defaultChecked={group.permissions.some((p) => p.name === m)}
                />
                {registry[m][0]}
              </label>
            ))}
            <button disabled={busy} className="btn purple full">
              Save permissions
            </button>
          </form>
        </details>
      ))}
      <p role="status">{msg}</p>
    </details>
  )
}
