export async function request(action: string, body: unknown) {
  const res = await fetch('/api/' + action, {
    method: 'POST',
    ...(body instanceof FormData
      ? { body }
      : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  }).catch(() => {
    throw Error('Connection interrupted. Check your connection and try again.')
  })
  if (res.ok && action === 'export') {
    const href = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = href
    a.download = (body as { module: string }).module + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 2000)
    return
  }
  const data = await res.json().catch(() => {
    throw Error('We could not confirm the response. Please try again.')
  })
  if (!res.ok) throw Error(data.error || 'Please try again.')
  return data
}
