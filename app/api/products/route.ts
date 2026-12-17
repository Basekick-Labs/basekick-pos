import { connection } from 'next/server'
import { json, write } from '@/lib/http'
import { createProduct, listProducts } from '@/lib/pos'

export async function GET() {
  await connection()
  return json(await listProducts())
}

export function POST(req: Request) {
  return write(req, (body) => createProduct(body))
}
