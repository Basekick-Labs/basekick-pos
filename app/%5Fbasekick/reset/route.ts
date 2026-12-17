import { reset } from '@/lib/db'
import { fromBasekick } from '@/lib/task-auth'

// The nightly reset task: POST /_basekick/reset, signed by Basekick.
export async function POST(req: Request) {
  if (!fromBasekick(req, '/_basekick/reset')) return new Response('forbidden\n', { status: 403 })
  await reset()
  return new Response('reset\n', { status: 200, headers: { 'Content-Type': 'text/plain' } })
}
