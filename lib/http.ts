import 'server-only'
import { PosError } from './pos'

/** 60 writes a minute per client address, in memory (one replica). */
const WINDOW_MS = 60_000
const LIMIT = 60
const hits = new Map<string, { start: number; n: number }>()

function clientAddress(req: Request): string {
  // The edge appends the address it saw to X-Forwarded-For: take the last
  // hop, which a client can't forge by sending its own header.
  const xff = req.headers.get('x-forwarded-for')
  return (xff?.split(',').pop() ?? '').trim() || 'unknown'
}

function allow(req: Request): boolean {
  const now = Date.now()
  if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k)
  const key = clientAddress(req)
  const h = hits.get(key)
  if (!h || now - h.start > WINDOW_MS) {
    hits.set(key, { start: now, n: 1 })
    return true
  }
  h.n++
  return h.n <= LIMIT
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Runs a write: rate-limited, JSON in and out, PosErrors as their status. */
export async function write(req: Request, fn: (body: Record<string, unknown>) => Promise<unknown>) {
  if (!allow(req)) return json({ error: 'Too many changes at once. Wait a minute and try again.' }, 429)
  let body: Record<string, unknown> = {}
  if (req.method !== 'DELETE') {
    const text = await req.text()
    if (text.length > 32_000) return json({ error: 'That request is too large.' }, 413)
    try {
      const parsed = text ? JSON.parse(text) : {}
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error()
      body = parsed
    } catch {
      return json({ error: 'The request must be a JSON object.' }, 400)
    }
  }
  try {
    return json(await fn(body))
  } catch (err) {
    if (err instanceof PosError) return json({ error: err.message }, err.status)
    console.error('pos:', (err as Error).message)
    return json({ error: 'Something went wrong. Try again.' }, 500)
  }
}

export function parseId(s: string): number {
  const n = Number(s)
  if (!/^[0-9]{1,15}$/.test(s) || !Number.isSafeInteger(n) || n < 1) throw new PosError(404, 'Not found.')
  return n
}
