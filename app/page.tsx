import { connection } from 'next/server'
import { Register } from '@/components/register'
import { listProducts } from '@/lib/pos'

export default async function Page() {
  await connection()
  const products = await listProducts()
  return (
    <div className="relative">
      <div aria-hidden="true" className="sky-wash pointer-events-none absolute inset-x-0 top-0 h-72" />
      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-semibold tracking-[-0.03em] text-ink">Register</h1>
        <Register products={products} />
      </div>
    </div>
  )
}
